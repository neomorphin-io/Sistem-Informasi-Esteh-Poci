const { prisma } = require('../config/prisma');
const { AppError, sendSuccess, asyncHandler } = require('../utils/apiResponse');
const { generatePurchaseNumber } = require('../utils/codeGenerator');
const { logActivity } = require('../utils/activityLogger');

const listPurchases = asyncHandler(async (req, res) => {
  const { search, status, supplierId, startDate, endDate } = req.query;

  const where = {};
  if (status && status !== 'all') {
    where.status = String(status).toUpperCase();
  }
  if (supplierId && supplierId !== 'all') {
    where.supplierId = Number(supplierId);
  }
  if (search && String(search).trim()) {
    const q = String(search).trim();
    where.OR = [
      { purchaseNumber: { contains: q, mode: 'insensitive' } },
      { supplier: { name: { contains: q, mode: 'insensitive' } } },
    ];
  }
  if (startDate || endDate) {
    where.purchaseDate = {};
    if (startDate) where.purchaseDate.gte = new Date(`${startDate}T00:00:00.000`);
    if (endDate) where.purchaseDate.lte = new Date(`${endDate}T23:59:59.999`);
  }

  const [purchases, allCounts] = await Promise.all([
    prisma.purchase.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        supplier: true,
        createdBy: { select: { id: true, fullName: true } },
        receivedBy: { select: { id: true, fullName: true } },
        details: {
          include: {
            ingredient: { select: { id: true, code: true, name: true, unit: true } },
          },
        },
      },
    }),
    prisma.purchase.groupBy({
      by: ['status'],
      _count: { id: true },
      _sum: { totalAmount: true },
    }),
  ]);

  const summary = {
    totalOrders: 0,
    pendingCount: 0,
    receivedCount: 0,
    cancelledCount: 0,
    totalReceivedAmount: 0,
  };

  for (const row of allCounts) {
    summary.totalOrders += row._count.id;
    if (row.status === 'PENDING') summary.pendingCount = row._count.id;
    if (row.status === 'RECEIVED') {
      summary.receivedCount = row._count.id;
      summary.totalReceivedAmount = Number(row._sum.totalAmount || 0);
    }
    if (row.status === 'CANCELLED') summary.cancelledCount = row._count.id;
  }

  return sendSuccess(res, purchases, 'Data pembelian berhasil dimuat.', 200, summary);
});

const createPurchase = asyncHandler(async (req, res) => {
  const { supplierId, purchaseDate, items, notes, receiveImmediately = false } = req.body;

  if (!supplierId) throw new AppError('Pemasok wajib dipilih.', 400);
  if (!Array.isArray(items) || items.length === 0) {
    throw new AppError('Daftar bahan baku yang dibeli tidak boleh kosong.', 400);
  }

  const created = await prisma.$transaction(async (tx) => {
    const supplier = await tx.supplier.findUnique({ where: { id: Number(supplierId) } });
    if (!supplier) throw new AppError('Data pemasok tidak ditemukan.', 404);

    let totalAmount = 0;
    const preparedDetails = [];

    for (const item of items) {
      const ingredientId = Number(item.ingredientId);
      const quantity = Number(item.quantity);
      const unitPrice = Number(item.unitPrice);

      if (!ingredientId || Number.isNaN(quantity) || quantity <= 0) {
        throw new AppError('Jumlah pembelian bahan baku harus lebih dari 0.', 400);
      }
      if (Number.isNaN(unitPrice) || unitPrice < 0) {
        throw new AppError('Harga satuan pembelian bahan baku tidak valid.', 400);
      }

      const subtotal = Number((quantity * unitPrice).toFixed(2));
      totalAmount = Number((totalAmount + subtotal).toFixed(2));

      preparedDetails.push({
        ingredientId,
        quantity,
        unitPrice,
        subtotal,
      });
    }

    const purchaseNumber = await generatePurchaseNumber(tx);
    const initialStatus = receiveImmediately ? 'RECEIVED' : 'PENDING';

    const po = await tx.purchase.create({
      data: {
        purchaseNumber,
        supplierId: supplier.id,
        userId: req.user.id,
        purchaseDate: purchaseDate ? new Date(purchaseDate) : new Date(),
        totalAmount,
        status: initialStatus,
        receivedAt: receiveImmediately ? new Date() : null,
        receivedById: receiveImmediately ? req.user.id : null,
        notes: notes ? String(notes).trim() : null,
        details: {
          create: preparedDetails,
        },
      },
      include: {
        supplier: true,
        details: { include: { ingredient: true } },
      },
    });

    // Business Rule 7: Stok bahan baku hanya bertambah setelah pembelian dikonfirmasi diterima
    if (receiveImmediately) {
      for (const det of po.details) {
        const ing = det.ingredient;
        const stockBefore = Number(ing.currentStock);
        const qtyAdded = Number(det.quantity);
        const stockAfter = Number((stockBefore + qtyAdded).toFixed(2));

        await tx.ingredient.update({
          where: { id: ing.id },
          data: {
            currentStock: stockAfter,
            costPerUnit: Number(det.unitPrice),
          },
        });

        await tx.stockMovement.create({
          data: {
            ingredientId: ing.id,
            userId: req.user.id,
            movementType: 'PURCHASE',
            quantity: qtyAdded,
            stockBefore,
            stockAfter,
            referenceType: 'PURCHASE',
            referenceId: purchaseNumber,
            notes: `Penerimaan pembelian bahan baku ${purchaseNumber} (${supplier.name})`,
          },
        });
      }
    }

    await logActivity(tx, {
      userId: req.user.id,
      action: 'CREATE_PURCHASE',
      module: 'PURCHASE',
      description: `Membuat pembelian ${purchaseNumber} ke "${supplier.name}" senilai Rp ${totalAmount.toLocaleString('id-ID')} (${initialStatus}).`,
      ipAddress: req.ip,
    });

    return po;
  }, { maxWait: 10000, timeout: 30000 });

  return sendSuccess(
    res,
    created,
    receiveImmediately
      ? 'Pembelian berhasil disimpan dan stok bahan baku telah ditambahkan.'
      : 'Catatan pembelian berhasil dibuat. Konfirmasi penerimaan saat barang tiba untuk menambah stok.',
    201
  );
});

const confirmReceivePurchase = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);

  const updated = await prisma.$transaction(async (tx) => {
    const po = await tx.purchase.findUnique({
      where: { id },
      include: {
        supplier: true,
        details: { include: { ingredient: true } },
      },
    });

    if (!po) throw new AppError('Catatan pembelian tidak ditemukan.', 404);
    if (po.status === 'RECEIVED') {
      throw new AppError('Pembelian ini sudah dikonfirmasi diterima sebelumnya.', 400);
    }
    if (po.status === 'CANCELLED') {
      throw new AppError('Pembelian yang sudah dibatalkan tidak dapat diterima.', 400);
    }

    for (const det of po.details) {
      const ing = await tx.ingredient.findUnique({ where: { id: det.ingredientId } });
      if (!ing) continue;

      const stockBefore = Number(ing.currentStock);
      const qtyAdded = Number(det.quantity);
      const stockAfter = Number((stockBefore + qtyAdded).toFixed(2));

      await tx.ingredient.update({
        where: { id: ing.id },
        data: {
          currentStock: stockAfter,
          costPerUnit: Number(det.unitPrice),
        },
      });

      await tx.stockMovement.create({
        data: {
          ingredientId: ing.id,
          userId: req.user.id,
          movementType: 'PURCHASE',
          quantity: qtyAdded,
          stockBefore,
          stockAfter,
          referenceType: 'PURCHASE',
          referenceId: po.purchaseNumber,
          notes: `Penerimaan barang PO ${po.purchaseNumber} dari ${po.supplier.name}`,
        },
      });
    }

    const receivedPo = await tx.purchase.update({
      where: { id },
      data: {
        status: 'RECEIVED',
        receivedAt: new Date(),
        receivedById: req.user.id,
      },
      include: {
        supplier: true,
        createdBy: { select: { id: true, fullName: true } },
        receivedBy: { select: { id: true, fullName: true } },
        details: { include: { ingredient: true } },
      },
    });

    await logActivity(tx, {
      userId: req.user.id,
      action: 'RECEIVE_PURCHASE',
      module: 'PURCHASE',
      description: `Mengonfirmasi penerimaan barang ${po.purchaseNumber}. Stok bahan baku bertambah otomatis.`,
      ipAddress: req.ip,
    });

    return receivedPo;
  }, { maxWait: 10000, timeout: 30000 });

  return sendSuccess(
    res,
    updated,
    `Penerimaan barang ${updated.purchaseNumber} dikonfirmasi! Stok bahan baku telah diperbarui.`
  );
});

const cancelPurchase = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = await prisma.purchase.findUnique({ where: { id } });

  if (!existing) throw new AppError('Catatan pembelian tidak ditemukan.', 404);
  if (existing.status === 'RECEIVED') {
    throw new AppError(
      'Pembelian yang barangnya sudah diterima tidak dapat dibatalkan langsung. Gunakan penyesuaian stok bila diperlukan.',
      400
    );
  }

  const cancelled = await prisma.purchase.update({
    where: { id },
    data: { status: 'CANCELLED' },
  });

  await logActivity(null, {
    userId: req.user.id,
    action: 'CANCEL_PURCHASE',
    module: 'PURCHASE',
    description: `Membatalkan pesanan pembelian ${existing.purchaseNumber}.`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, cancelled, 'Catatan pembelian berhasil dibatalkan.');
});

module.exports = {
  listPurchases,
  createPurchase,
  confirmReceivePurchase,
  cancelPurchase,
};

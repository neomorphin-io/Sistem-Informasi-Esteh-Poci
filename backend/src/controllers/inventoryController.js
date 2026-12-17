const { prisma } = require('../config/prisma');
const { AppError, sendSuccess, asyncHandler } = require('../utils/apiResponse');
const { logActivity } = require('../utils/activityLogger');

const listIngredients = asyncHandler(async (req, res) => {
  const { search, lowStockOnly } = req.query;

  const where = { isActive: true };
  if (search && String(search).trim()) {
    const q = String(search).trim();
    where.OR = [
      { name: { contains: q, mode: 'insensitive' } },
      { code: { contains: q, mode: 'insensitive' } },
    ];
  }

  const ingredients = await prisma.ingredient.findMany({
    where,
    include: {
      _count: {
        select: { recipes: true, stockMovements: true },
      },
    },
    orderBy: { name: 'asc' },
  });

  let totalInventoryValue = 0;
  let lowStockCount = 0;

  let formatted = ingredients.map((ing) => {
    const current = Number(ing.currentStock);
    const minimum = Number(ing.minimumStock);
    const cost = Number(ing.costPerUnit);
    const totalValue = Number((current * cost).toFixed(2));
    totalInventoryValue += totalValue;

    let status = 'SAFE';
    if (current <= 0) {
      status = 'OUT_OF_STOCK';
      lowStockCount += 1;
    } else if (current <= minimum) {
      status = 'LOW_STOCK';
      lowStockCount += 1;
    }

    const stockRatio = minimum > 0 ? Number(((current / (minimum * 2)) * 100).toFixed(1)) : 100;

    return {
      ...ing,
      currentStock: current,
      minimumStock: minimum,
      costPerUnit: cost,
      totalValue,
      status,
      stockRatio: Math.min(100, Math.max(4, stockRatio)),
      usedInProductsCount: ing._count.recipes,
    };
  });

  if (lowStockOnly === 'true') {
    formatted = formatted.filter((i) => i.status !== 'SAFE');
  }

  return sendSuccess(
    res,
    formatted,
    'Daftar persediaan bahan baku berhasil dimuat.',
    200,
    {
      totalIngredients: ingredients.length,
      lowStockCount,
      safeStockCount: ingredients.length - lowStockCount,
      totalInventoryValue: Number(totalInventoryValue.toFixed(2)),
    }
  );
});

const createIngredient = asyncHandler(async (req, res) => {
  const { code, name, unit, currentStock = 0, minimumStock = 0, costPerUnit = 0, notes } = req.body;

  if (!name || !String(name).trim()) {
    throw new AppError('Nama bahan baku wajib diisi.', 400);
  }
  if (!unit || !String(unit).trim()) {
    throw new AppError('Satuan bahan baku wajib diisi (contoh: gram, ml, pcs).', 400);
  }

  let autoCode = code && String(code).trim() ? String(code).trim().toUpperCase() : '';
  if (!autoCode) {
    const lastIng = await prisma.ingredient.findFirst({
      orderBy: { id: 'desc' },
      select: { id: true },
    });
    autoCode = `ING-${String((lastIng?.id || 0) + 1).padStart(3, '0')}`;
  }

  const initialStock = Math.max(0, Number(currentStock || 0));

  const created = await prisma.$transaction(async (tx) => {
    const ing = await tx.ingredient.create({
      data: {
        code: autoCode,
        name: String(name).trim(),
        unit: String(unit).trim(),
        currentStock: initialStock,
        minimumStock: Math.max(0, Number(minimumStock || 0)),
        costPerUnit: Math.max(0, Number(costPerUnit || 0)),
        notes: notes ? String(notes).trim() : null,
      },
    });

    if (initialStock > 0) {
      await tx.stockMovement.create({
        data: {
          ingredientId: ing.id,
          userId: req.user.id,
          movementType: 'IN',
          quantity: initialStock,
          stockBefore: 0,
          stockAfter: initialStock,
          referenceType: 'MANUAL',
          notes: 'Saldo stok awal pendaftaran bahan baku',
        },
      });
    }

    await logActivity(tx, {
      userId: req.user.id,
      action: 'CREATE_INGREDIENT',
      module: 'INVENTORY',
      description: `Menambahkan bahan baku "${ing.name}" (${ing.unit}).`,
      ipAddress: req.ip,
    });

    return ing;
  }, { maxWait: 10000, timeout: 25000 });

  return sendSuccess(res, created, 'Bahan baku berhasil ditambahkan.', 201);
});

const updateIngredient = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { name, unit, minimumStock, costPerUnit, notes, isActive } = req.body;

  const existing = await prisma.ingredient.findUnique({ where: { id } });
  if (!existing) throw new AppError('Bahan baku tidak ditemukan.', 404);

  const updated = await prisma.ingredient.update({
    where: { id },
    data: {
      ...(name !== undefined ? { name: String(name).trim() } : {}),
      ...(unit !== undefined ? { unit: String(unit).trim() } : {}),
      ...(minimumStock !== undefined ? { minimumStock: Math.max(0, Number(minimumStock)) } : {}),
      ...(costPerUnit !== undefined ? { costPerUnit: Math.max(0, Number(costPerUnit)) } : {}),
      ...(notes !== undefined ? { notes: notes ? String(notes).trim() : null } : {}),
      ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
    },
  });

  await logActivity(null, {
    userId: req.user.id,
    action: 'UPDATE_INGREDIENT',
    module: 'INVENTORY',
    description: `Memperbarui informasi bahan baku "${updated.name}".`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, updated, 'Informasi bahan baku berhasil diperbarui.');
});

const deleteIngredient = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = await prisma.ingredient.findUnique({
    where: { id },
    include: {
      _count: { select: { recipes: true, stockMovements: true, purchaseDetails: true } },
    },
  });
  if (!existing) throw new AppError('Bahan baku tidak ditemukan.', 404);

  if (existing._count.recipes > 0 || existing._count.purchaseDetails > 0) {
    throw new AppError(
      `Bahan baku "${existing.name}" masih digunakan pada resep produk atau riwayat pembelian dan tidak dapat dihapus.`,
      400
    );
  }

  await prisma.$transaction([
    prisma.stockMovement.deleteMany({ where: { ingredientId: id } }),
    prisma.ingredient.delete({ where: { id } }),
  ]);

  return sendSuccess(res, null, 'Bahan baku berhasil dihapus.');
});

const recordStockMovement = asyncHandler(async (req, res) => {
  const { ingredientId, movementType, quantity, actualStock, notes } = req.body;

  if (!ingredientId) throw new AppError('Bahan baku wajib dipilih.', 400);
  const type = String(movementType || '').toUpperCase();
  if (!['IN', 'OUT', 'ADJUSTMENT'].includes(type)) {
    throw new AppError('Jenis pergerakan stok harus berupa IN (Masuk), OUT (Keluar), atau ADJUSTMENT (Penyesuaian).', 400);
  }

  const result = await prisma.$transaction(async (tx) => {
    const ing = await tx.ingredient.findUnique({ where: { id: Number(ingredientId) } });
    if (!ing) throw new AppError('Bahan baku tidak ditemukan.', 404);

    const stockBefore = Number(ing.currentStock);
    let stockAfter = stockBefore;
    let delta = 0;

    if (type === 'IN') {
      const qty = Number(quantity);
      if (Number.isNaN(qty) || qty <= 0) {
        throw new AppError('Jumlah stok masuk harus lebih dari 0.', 400);
      }
      delta = qty;
      stockAfter = Number((stockBefore + qty).toFixed(2));
    } else if (type === 'OUT') {
      const qty = Number(quantity);
      if (Number.isNaN(qty) || qty <= 0) {
        throw new AppError('Jumlah stok keluar harus lebih dari 0.', 400);
      }
      if (qty > stockBefore) {
        throw new AppError(
          `Jumlah stok keluar (${qty} ${ing.unit}) melebihi stok tersedia (${stockBefore} ${ing.unit}).`,
          400
        );
      }
      delta = -qty;
      stockAfter = Number((stockBefore - qty).toFixed(2));
    } else if (type === 'ADJUSTMENT') {
      if (actualStock !== undefined && actualStock !== null && actualStock !== '') {
        const target = Number(actualStock);
        if (Number.isNaN(target) || target < 0) {
          throw new AppError('Nilai stok fisik aktual tidak boleh negatif.', 400);
        }
        stockAfter = Number(target.toFixed(2));
        delta = Number((stockAfter - stockBefore).toFixed(2));
      } else {
        const adj = Number(quantity);
        if (Number.isNaN(adj) || adj === 0) {
          throw new AppError('Nilai penyesuaian stok tidak valid.', 400);
        }
        stockAfter = Number((stockBefore + adj).toFixed(2));
        if (stockAfter < 0) {
          throw new AppError('Hasil penyesuaian stok tidak boleh bernilai negatif.', 400);
        }
        delta = adj;
      }
    }

    const updatedIng = await tx.ingredient.update({
      where: { id: ing.id },
      data: { currentStock: stockAfter },
    });

    const movement = await tx.stockMovement.create({
      data: {
        ingredientId: ing.id,
        userId: req.user.id,
        movementType: type,
        quantity: delta,
        stockBefore,
        stockAfter,
        referenceType: 'MANUAL',
        notes: notes ? String(notes).trim() : `Pencatatan ${type} manual`,
      },
      include: {
        ingredient: true,
        user: { select: { id: true, fullName: true } },
      },
    });

    await logActivity(tx, {
      userId: req.user.id,
      action: `STOCK_${type}`,
      module: 'INVENTORY',
      description: `Perubahan stok (${type}) "${ing.name}": ${stockBefore} -> ${stockAfter} ${ing.unit}.`,
      ipAddress: req.ip,
    });

    return { ingredient: updatedIng, movement };
  }, { maxWait: 10000, timeout: 25000 });

  return sendSuccess(res, result, 'Perubahan stok bahan baku berhasil dicatat.', 201);
});

const listStockMovements = asyncHandler(async (req, res) => {
  const { ingredientId, movementType, startDate, endDate, limit = 100 } = req.query;

  const where = {};
  if (ingredientId && ingredientId !== 'all') {
    where.ingredientId = Number(ingredientId);
  }
  if (movementType && movementType !== 'all') {
    where.movementType = String(movementType).toUpperCase();
  }
  if (startDate || endDate) {
    where.createdAt = {};
    if (startDate) where.createdAt.gte = new Date(`${startDate}T00:00:00.000`);
    if (endDate) where.createdAt.lte = new Date(`${endDate}T23:59:59.999`);
  }

  const movements = await prisma.stockMovement.findMany({
    where,
    take: Math.min(500, Number(limit) || 100),
    orderBy: { createdAt: 'desc' },
    include: {
      ingredient: { select: { id: true, code: true, name: true, unit: true } },
      user: { select: { id: true, fullName: true } },
    },
  });

  return sendSuccess(res, movements);
});

module.exports = {
  listIngredients,
  createIngredient,
  updateIngredient,
  deleteIngredient,
  recordStockMovement,
  listStockMovements,
};

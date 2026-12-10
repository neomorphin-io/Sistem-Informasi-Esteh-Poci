const { prisma } = require('../config/prisma');
const { AppError, sendSuccess, asyncHandler } = require('../utils/apiResponse');
const { createSaleTransaction, cancelSaleTransaction } = require('../services/transactionService');
const { calculateUnitRecipeRequirements } = require('../services/recipeStockService');

const checkCartStock = asyncHandler(async (req, res) => {
  const { items = [] } = req.body;
  if (!Array.isArray(items) || items.length === 0) {
    return sendSuccess(res, { valid: true, insufficientIngredients: [] });
  }

  const productIds = [...new Set(items.map((i) => Number(i.productId)))];
  const products = await prisma.product.findMany({
    where: { id: { in: productIds } },
    include: {
      variants: true,
      recipes: { include: { ingredient: true } },
    },
  });
  const productMap = new Map(products.map((p) => [p.id, p]));
  const totalNeeds = new Map();

  for (const rawItem of items) {
    const product = productMap.get(Number(rawItem.productId));
    if (!product) continue;
    const qty = Number(rawItem.quantity || 1);
    const selectedVariant = rawItem.variantId
      ? product.variants.find((v) => v.id === Number(rawItem.variantId))
      : null;

    const reqs = calculateUnitRecipeRequirements(product, selectedVariant);
    for (const r of reqs) {
      totalNeeds.set(
        r.ingredientId,
        Number(((totalNeeds.get(r.ingredientId) || 0) + r.quantity * qty).toFixed(2))
      );
    }
  }

  const neededIds = Array.from(totalNeeds.keys());
  const insufficient = [];
  if (neededIds.length > 0) {
    const dbIngredients = await prisma.ingredient.findMany({
      where: { id: { in: neededIds } },
    });
    const ingMap = new Map(dbIngredients.map((i) => [i.id, i]));

    for (const [ingId, neededQty] of totalNeeds.entries()) {
      const ing = ingMap.get(ingId);
      const avail = ing ? Number(ing.currentStock) : 0;
      if (!ing || avail < neededQty) {
        insufficient.push({
          ingredientId: ingId,
          name: ing ? ing.name : `Bahan #${ingId}`,
          unit: ing ? ing.unit : '',
          required: neededQty,
          available: avail,
        });
      }
    }
  }

  return sendSuccess(res, {
    valid: insufficient.length === 0,
    insufficientIngredients: insufficient,
  });
});

const createTransaction = asyncHandler(async (req, res) => {
  const {
    items,
    customerId,
    paymentMethod,
    amountPaid,
    discountAmount,
    notes,
    referenceNote,
  } = req.body;

  const created = await createSaleTransaction({
    user: req.user,
    items,
    customerId,
    paymentMethod,
    amountPaid,
    discountAmount,
    notes,
    referenceNote,
    ipAddress: req.ip,
  });

  const settings = await prisma.businessSetting.findFirst();

  return sendSuccess(
    res,
    {
      transaction: created,
      receiptSettings: settings,
    },
    `Transaksi ${created.transactionNumber} berhasil disimpan!`,
    201
  );
});

const listTransactions = asyncHandler(async (req, res) => {
  const {
    search,
    startDate,
    endDate,
    cashierId,
    paymentMethod,
    status,
    page = 1,
    limit = 25,
  } = req.query;

  const where = {};

  if (search && String(search).trim()) {
    const q = String(search).trim();
    where.OR = [
      { transactionNumber: { contains: q, mode: 'insensitive' } },
      { customer: { name: { contains: q, mode: 'insensitive' } } },
    ];
  }

  if (startDate || endDate) {
    where.createdAt = {};
    if (startDate) where.createdAt.gte = new Date(`${startDate}T00:00:00.000`);
    if (endDate) where.createdAt.lte = new Date(`${endDate}T23:59:59.999`);
  }

  if (cashierId && cashierId !== 'all') {
    where.userId = Number(cashierId);
  }

  if (paymentMethod && paymentMethod !== 'all') {
    where.paymentMethod = String(paymentMethod).toUpperCase();
  }

  if (status && status !== 'all') {
    where.status = String(status).toUpperCase();
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const take = Math.min(200, Math.max(1, Number(limit) || 25));
  const skip = (pageNum - 1) * take;

  const [total, transactions] = await Promise.all([
    prisma.transaction.count({ where }),
    prisma.transaction.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: 'desc' },
      include: {
        cashier: { select: { id: true, fullName: true, username: true } },
        cancelledBy: { select: { id: true, fullName: true } },
        customer: { select: { id: true, name: true, phone: true } },
        details: true,
        payments: true,
      },
    }),
  ]);

  return sendSuccess(res, transactions, 'Riwayat transaksi berhasil dimuat.', 200, {
    page: pageNum,
    limit: take,
    total,
    totalPages: Math.ceil(total / take) || 1,
  });
});

const getTransactionById = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const transaction = await prisma.transaction.findUnique({
    where: { id },
    include: {
      cashier: { select: { id: true, fullName: true, username: true } },
      cancelledBy: { select: { id: true, fullName: true } },
      customer: true,
      details: true,
      payments: true,
    },
  });

  if (!transaction) throw new AppError('Data transaksi tidak ditemukan.', 404);
  const settings = await prisma.businessSetting.findFirst();

  return sendSuccess(res, {
    transaction,
    receiptSettings: settings,
  });
});

const cancelTransaction = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { cancelReason, restoreStock = true } = req.body;

  const updated = await cancelSaleTransaction({
    transactionId: id,
    user: req.user,
    cancelReason,
    restoreStock,
    ipAddress: req.ip,
  });

  return sendSuccess(res, updated, `Transaksi ${updated.transactionNumber} berhasil dibatalkan.`);
});

module.exports = {
  checkCartStock,
  createTransaction,
  listTransactions,
  getTransactionById,
  cancelTransaction,
};

const { prisma } = require('../config/prisma');
const { sendSuccess, asyncHandler } = require('../utils/apiResponse');

const getReports = asyncHandler(async (req, res) => {
  const now = new Date();
  const defaultStart = new Date(now);
  defaultStart.setDate(defaultStart.getDate() - 29);
  defaultStart.setHours(0, 0, 0, 0);

  const start = req.query.startDate
    ? new Date(`${req.query.startDate}T00:00:00.000`)
    : defaultStart;
  const end = req.query.endDate
    ? new Date(`${req.query.endDate}T23:59:59.999`)
    : new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  // Business Rule 13: Laporan hanya menghitung transaksi yang berstatus berhasil (COMPLETED)
  const [transactions, ingredients, stockMovements, settings] = await Promise.all([
    prisma.transaction.findMany({
      where: {
        status: 'COMPLETED',
        createdAt: { gte: start, lte: end },
      },
      include: {
        cashier: { select: { id: true, fullName: true } },
        customer: { select: { id: true, name: true } },
        details: {
          include: {
            product: { include: { category: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.ingredient.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    }),
    prisma.stockMovement.findMany({
      where: {
        createdAt: { gte: start, lte: end },
      },
      include: {
        ingredient: { select: { id: true, code: true, name: true, unit: true } },
        user: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 300,
    }),
    prisma.businessSetting.findFirst(),
  ]);

  let totalRevenue = 0;
  let totalDiscount = 0;
  let totalCogs = 0;
  let totalItemsSold = 0;

  const dailySalesMap = new Map();
  const paymentMethodMap = new Map([
    ['CASH', { method: 'CASH', label: 'Tunai', count: 0, revenue: 0 }],
    ['QRIS', { method: 'QRIS', label: 'QRIS', count: 0, revenue: 0 }],
  ]);
  const productReportMap = new Map();
  const cashierReportMap = new Map();

  for (const trx of transactions) {
    const rev = Number(trx.totalAmount);
    const disc = Number(trx.discountAmount);
    const cost = Number(trx.totalCost);

    totalRevenue += rev;
    totalDiscount += disc;
    totalCogs += cost;

    const dateKey = new Date(trx.createdAt).toISOString().slice(0, 10);
    const dayRow = dailySalesMap.get(dateKey) || {
      date: dateKey,
      transactionCount: 0,
      itemsSold: 0,
      revenue: 0,
      cogs: 0,
      grossProfit: 0,
    };
    dayRow.transactionCount += 1;
    dayRow.revenue = Number((dayRow.revenue + rev).toFixed(2));
    dayRow.cogs = Number((dayRow.cogs + cost).toFixed(2));
    dayRow.grossProfit = Number((dayRow.revenue - dayRow.cogs).toFixed(2));

    const pmRow = paymentMethodMap.get(trx.paymentMethod) || {
      method: trx.paymentMethod,
      label: trx.paymentMethod,
      count: 0,
      revenue: 0,
    };
    pmRow.count += 1;
    pmRow.revenue = Number((pmRow.revenue + rev).toFixed(2));
    paymentMethodMap.set(trx.paymentMethod, pmRow);

    const cashierName = trx.cashier?.fullName || 'Kasir';
    const cashierRow = cashierReportMap.get(trx.userId) || {
      userId: trx.userId,
      cashierName,
      transactionCount: 0,
      revenue: 0,
    };
    cashierRow.transactionCount += 1;
    cashierRow.revenue = Number((cashierRow.revenue + rev).toFixed(2));
    cashierReportMap.set(trx.userId, cashierRow);

    for (const det of trx.details) {
      totalItemsSold += det.quantity;
      dayRow.itemsSold += det.quantity;

      const lineRevenue = Number(det.subtotal);
      const lineCost = Number(det.unitCostSnapshot) * det.quantity;
      const prodRow = productReportMap.get(det.productId) || {
        productId: det.productId,
        productName: det.productNameSnapshot,
        categoryName: det.product?.category?.name || 'Minuman',
        quantitySold: 0,
        revenue: 0,
        estimatedCost: 0,
        estimatedProfit: 0,
      };
      prodRow.quantitySold += det.quantity;
      prodRow.revenue = Number((prodRow.revenue + lineRevenue).toFixed(2));
      prodRow.estimatedCost = Number((prodRow.estimatedCost + lineCost).toFixed(2));
      prodRow.estimatedProfit = Number((prodRow.revenue - prodRow.estimatedCost).toFixed(2));
      productReportMap.set(det.productId, prodRow);
    }

    dailySalesMap.set(dateKey, dayRow);
  }

  const totalTransactions = transactions.length;
  const estimatedGrossProfit = Number((totalRevenue - totalCogs).toFixed(2));
  const profitMargin =
    totalRevenue > 0 ? Number(((estimatedGrossProfit / totalRevenue) * 100).toFixed(1)) : 0;

  const inventoryItems = ingredients.map((ing) => {
    const current = Number(ing.currentStock);
    const min = Number(ing.minimumStock);
    const cost = Number(ing.costPerUnit);
    return {
      id: ing.id,
      code: ing.code,
      name: ing.name,
      unit: ing.unit,
      currentStock: current,
      minimumStock: min,
      costPerUnit: cost,
      stockValue: Number((current * cost).toFixed(2)),
      isLowStock: current <= min,
      status: current <= 0 ? 'Habis' : current <= min ? 'Hampir Habis' : 'Aman',
    };
  });

  return sendSuccess(res, {
    businessName: settings?.businessName || 'Es Teh Poci',
    outletName: settings?.outletName || 'Outlet Utama',
    period: {
      startDate: start.toISOString(),
      endDate: end.toISOString(),
    },
    summary: {
      totalTransactions,
      totalItemsSold,
      totalRevenue: Number(totalRevenue.toFixed(2)),
      totalDiscount: Number(totalDiscount.toFixed(2)),
      estimatedCogs: Number(totalCogs.toFixed(2)),
      estimatedGrossProfit,
      profitMargin,
      averagePerTransaction:
        totalTransactions > 0 ? Number((totalRevenue / totalTransactions).toFixed(2)) : 0,
    },
    salesReport: {
      dailyBreakdown: Array.from(dailySalesMap.values()).sort((a, b) =>
        b.date.localeCompare(a.date)
      ),
      byPaymentMethod: Array.from(paymentMethodMap.values()),
      byCashier: Array.from(cashierReportMap.values()).sort((a, b) => b.revenue - a.revenue),
    },
    productReport: Array.from(productReportMap.values()).sort(
      (a, b) => b.quantitySold - a.quantitySold
    ),
    financialReport: {
      totalRevenue: Number(totalRevenue.toFixed(2)),
      estimatedCogs: Number(totalCogs.toFixed(2)),
      estimatedGrossProfit,
      profitMargin,
      dailyFinancials: Array.from(dailySalesMap.values()).sort((a, b) =>
        a.date.localeCompare(b.date)
      ),
    },
    inventoryReport: {
      totalIngredients: inventoryItems.length,
      lowStockItems: inventoryItems.filter((i) => i.isLowStock),
      totalStockValue: Number(
        inventoryItems.reduce((acc, i) => acc + i.stockValue, 0).toFixed(2)
      ),
      allStock: inventoryItems,
      recentMovements: stockMovements,
    },
  });
});

module.exports = {
  getReports,
};

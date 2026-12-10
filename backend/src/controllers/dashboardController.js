const { prisma } = require('../config/prisma');
const { sendSuccess, asyncHandler } = require('../utils/apiResponse');

function resolveDateRange(query) {
  const now = new Date();
  const period = String(query.period || 'monthly').toLowerCase();

  if (query.startDate && query.endDate) {
    const start = new Date(`${query.startDate}T00:00:00.000`);
    const end = new Date(`${query.endDate}T23:59:59.999`);
    return { start, end, period: 'custom' };
  }

  const end = new Date(now);
  end.setHours(23, 59, 59, 999);
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);

  if (period === 'daily' || period === 'today') {
    return { start, end, period: 'daily' };
  }
  if (period === 'weekly') {
    start.setDate(start.getDate() - 6);
    return { start, end, period: 'weekly' };
  }
  if (period === 'yearly') {
    start.setMonth(0, 1);
    return { start, end, period: 'yearly' };
  }
  // default: last 30 days (monthly)
  start.setDate(start.getDate() - 29);
  return { start, end, period: 'monthly' };
}

const getDashboardData = asyncHandler(async (req, res) => {
  const { start, end, period } = resolveDateRange(req.query);

  const [completedTransactions, recentTransactions, allIngredients] = await Promise.all([
    prisma.transaction.findMany({
      where: {
        status: 'COMPLETED',
        createdAt: { gte: start, lte: end },
      },
      include: {
        details: {
          include: {
            product: {
              include: { category: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.transaction.findMany({
      take: 8,
      orderBy: { createdAt: 'desc' },
      include: {
        cashier: { select: { id: true, fullName: true } },
        customer: { select: { id: true, name: true } },
        details: true,
      },
    }),
    prisma.ingredient.findMany({
      where: { isActive: true },
      orderBy: { currentStock: 'asc' },
    }),
  ]);

  let totalSales = 0;
  let totalCogs = 0;
  let totalProductsSold = 0;

  const trendMap = new Map();
  const productAgg = new Map();
  const categoryAgg = new Map();
  const paymentAgg = { CASH: 0, QRIS: 0 };

  for (const trx of completedTransactions) {
    const amount = Number(trx.totalAmount);
    const cost = Number(trx.totalCost);
    totalSales += amount;
    totalCogs += cost;

    paymentAgg[trx.paymentMethod] = (paymentAgg[trx.paymentMethod] || 0) + amount;

    const d = new Date(trx.createdAt);
    let bucketKey;
    let bucketLabel;
    if (period === 'daily') {
      const hour = String(d.getHours()).padStart(2, '0');
      bucketKey = `${hour}:00`;
      bucketLabel = `${hour}:00`;
    } else if (period === 'yearly') {
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
      bucketKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      bucketLabel = monthNames[d.getMonth()];
    } else {
      bucketKey = d.toISOString().slice(0, 10);
      bucketLabel = d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
    }

    const existingBucket = trendMap.get(bucketKey) || {
      key: bucketKey,
      label: bucketLabel,
      revenue: 0,
      cogs: 0,
      grossProfit: 0,
      transactions: 0,
    };
    existingBucket.revenue = Number((existingBucket.revenue + amount).toFixed(2));
    existingBucket.cogs = Number((existingBucket.cogs + cost).toFixed(2));
    existingBucket.grossProfit = Number((existingBucket.revenue - existingBucket.cogs).toFixed(2));
    existingBucket.transactions += 1;
    trendMap.set(bucketKey, existingBucket);

    for (const det of trx.details) {
      totalProductsSold += det.quantity;
      const lineRev = Number(det.subtotal);

      // Product aggregation
      const pEntry = productAgg.get(det.productId) || {
        productId: det.productId,
        name: det.productNameSnapshot,
        categoryName: det.product?.category?.name || 'Minuman',
        imageUrl: det.product?.imageUrl || null,
        quantitySold: 0,
        revenue: 0,
      };
      pEntry.quantitySold += det.quantity;
      pEntry.revenue = Number((pEntry.revenue + lineRev).toFixed(2));
      productAgg.set(det.productId, pEntry);

      // Category aggregation
      const catName = det.product?.category?.name || 'Lainnya';
      const cEntry = categoryAgg.get(catName) || {
        name: catName,
        quantitySold: 0,
        revenue: 0,
      };
      cEntry.quantitySold += det.quantity;
      cEntry.revenue = Number((cEntry.revenue + lineRev).toFixed(2));
      categoryAgg.set(catName, cEntry);
    }
  }

  const totalTransactions = completedTransactions.length;
  const estimatedGrossProfit = Number((totalSales - totalCogs).toFixed(2));

  const topProducts = Array.from(productAgg.values())
    .sort((a, b) => b.quantitySold - a.quantitySold)
    .slice(0, 6)
    .map((item) => ({
      ...item,
      percentage: totalProductsSold > 0 ? Math.round((item.quantitySold / totalProductsSold) * 100) : 0,
    }));

  const categoryBreakdown = Array.from(categoryAgg.values())
    .sort((a, b) => b.revenue - a.revenue)
    .map((cat) => ({
      ...cat,
      percentage: totalSales > 0 ? Math.round((cat.revenue / totalSales) * 100) : 0,
    }));

  const lowStockIngredients = allIngredients
    .filter((ing) => Number(ing.currentStock) <= Number(ing.minimumStock))
    .map((ing) => ({
      id: ing.id,
      code: ing.code,
      name: ing.name,
      unit: ing.unit,
      currentStock: Number(ing.currentStock),
      minimumStock: Number(ing.minimumStock),
      status: Number(ing.currentStock) <= 0 ? 'OUT_OF_STOCK' : 'LOW_STOCK',
    }));

  return sendSuccess(res, {
    period,
    dateRange: {
      startDate: start.toISOString(),
      endDate: end.toISOString(),
    },
    kpi: {
      totalSales: Number(totalSales.toFixed(2)),
      totalTransactions,
      totalProductsSold,
      estimatedCogs: Number(totalCogs.toFixed(2)),
      estimatedGrossProfit,
      averageTransaction:
        totalTransactions > 0 ? Number((totalSales / totalTransactions).toFixed(2)) : 0,
    },
    salesTrend: Array.from(trendMap.values()),
    categoryBreakdown,
    paymentBreakdown: [
      {
        method: 'CASH',
        label: 'Tunai',
        amount: Number((paymentAgg.CASH || 0).toFixed(2)),
        percentage: totalSales > 0 ? Math.round(((paymentAgg.CASH || 0) / totalSales) * 100) : 0,
      },
      {
        method: 'QRIS',
        label: 'QRIS',
        amount: Number((paymentAgg.QRIS || 0).toFixed(2)),
        percentage: totalSales > 0 ? Math.round(((paymentAgg.QRIS || 0) / totalSales) * 100) : 0,
      },
    ],
    topProducts,
    lowStockIngredients,
    recentTransactions,
  });
});

module.exports = {
  getDashboardData,
};

const { prisma } = require('../config/prisma');
const { sendSuccess, asyncHandler } = require('../utils/apiResponse');
const { logActivity } = require('../utils/activityLogger');
const { resolveUploadedFileUrl } = require('../middlewares/uploadMiddleware');

async function ensureDefaultSettings() {
  // Jalur cepat: baca ketiga data sekaligus (1 round-trip). Pembuatan data default
  // hanya terjadi pada instalasi pertama.
  let [setting, pmCount, paymentMethods] = await Promise.all([
    prisma.businessSetting.findFirst(),
    prisma.paymentMethod.count(),
    prisma.paymentMethod.findMany({ orderBy: { id: 'asc' } }),
  ]);

  if (setting && pmCount > 0) {
    return { setting, paymentMethods };
  }

  if (!setting) {
    setting = await prisma.businessSetting.create({
      data: { id: 1 },
    });
  }

  if (pmCount === 0) {
    await prisma.paymentMethod.createMany({
      data: [
        {
          code: 'CASH',
          name: 'Tunai',
          description: 'Pembayaran uang tunai langsung di kasir',
          isActive: true,
        },
        {
          code: 'QRIS',
          name: 'QRIS',
          description: 'Pembayaran QRIS statis dengan konfirmasi kasir manual',
          isActive: true,
        },
      ],
    });
  }

  paymentMethods = await prisma.paymentMethod.findMany({ orderBy: { id: 'asc' } });
  return { setting, paymentMethods };
}

const getSettings = asyncHandler(async (_req, res) => {
  const data = await ensureDefaultSettings();
  return sendSuccess(res, data);
});

const updateSettings = asyncHandler(async (req, res) => {
  const { setting: current } = await ensureDefaultSettings();

  const {
    businessName,
    tagline,
    logoUrl,
    outletName,
    address,
    phone,
    email,
    receiptHeader,
    receiptFooter,
    showLogoOnReceipt,
    showCustomerOnReceipt,
    defaultMinStockAlert,
    enableLowStockBlock,
    paymentMethods,
  } = req.body;

  const uploadedLogo = req.file
    ? resolveUploadedFileUrl(req.file)
    : logoUrl !== undefined
    ? logoUrl
    : current.logoUrl;

  const updated = await prisma.$transaction(async (tx) => {
    const savedSetting = await tx.businessSetting.update({
      where: { id: current.id },
      data: {
        ...(businessName !== undefined ? { businessName: String(businessName).trim() } : {}),
        ...(tagline !== undefined ? { tagline: String(tagline).trim() } : {}),
        logoUrl: uploadedLogo,
        ...(outletName !== undefined ? { outletName: String(outletName).trim() } : {}),
        ...(address !== undefined ? { address: String(address).trim() } : {}),
        ...(phone !== undefined ? { phone: String(phone).trim() } : {}),
        ...(email !== undefined ? { email: email ? String(email).trim() : null } : {}),
        ...(receiptHeader !== undefined ? { receiptHeader: String(receiptHeader).trim() } : {}),
        ...(receiptFooter !== undefined ? { receiptFooter: String(receiptFooter).trim() } : {}),
        ...(showLogoOnReceipt !== undefined
          ? {
              showLogoOnReceipt:
                showLogoOnReceipt === 'false' ? false : Boolean(showLogoOnReceipt),
            }
          : {}),
        ...(showCustomerOnReceipt !== undefined
          ? {
              showCustomerOnReceipt:
                showCustomerOnReceipt === 'false' ? false : Boolean(showCustomerOnReceipt),
            }
          : {}),
        ...(defaultMinStockAlert !== undefined
          ? { defaultMinStockAlert: Math.max(0, Number(defaultMinStockAlert)) }
          : {}),
        ...(enableLowStockBlock !== undefined
          ? {
              enableLowStockBlock:
                enableLowStockBlock === 'false' ? false : Boolean(enableLowStockBlock),
            }
          : {}),
      },
    });

    if (paymentMethods !== undefined) {
      const parsedPm =
        typeof paymentMethods === 'string' ? JSON.parse(paymentMethods) : paymentMethods;
      if (Array.isArray(parsedPm)) {
        for (const pm of parsedPm) {
          if (!pm.code) continue;
          await tx.paymentMethod.updateMany({
            where: { code: String(pm.code).toUpperCase() },
            data: {
              ...(pm.name !== undefined ? { name: String(pm.name).trim() } : {}),
              ...(pm.description !== undefined ? { description: pm.description } : {}),
              ...(pm.isActive !== undefined ? { isActive: Boolean(pm.isActive) } : {}),
              ...(pm.qrisImageUrl !== undefined ? { qrisImageUrl: pm.qrisImageUrl } : {}),
            },
          });
        }
      }
    }

    await logActivity(tx, {
      userId: req.user.id,
      action: 'UPDATE_SETTINGS',
      module: 'SETTINGS',
      description: 'Memperbarui konfigurasi pengaturan sistem PociPOS.',
      ipAddress: req.ip,
    });

    const latestPaymentMethods = await tx.paymentMethod.findMany({ orderBy: { id: 'asc' } });
    return { setting: savedSetting, paymentMethods: latestPaymentMethods };
  });

  return sendSuccess(res, updated, 'Pengaturan sistem berhasil disimpan.');
});

module.exports = {
  getSettings,
  updateSettings,
};

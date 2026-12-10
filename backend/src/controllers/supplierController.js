const { prisma } = require('../config/prisma');
const { AppError, sendSuccess, asyncHandler } = require('../utils/apiResponse');
const { logActivity } = require('../utils/activityLogger');

const listSuppliers = asyncHandler(async (req, res) => {
  const { search } = req.query;
  const where = {};

  if (search && String(search).trim()) {
    const q = String(search).trim();
    where.OR = [
      { name: { contains: q, mode: 'insensitive' } },
      { phone: { contains: q, mode: 'insensitive' } },
      { contactPerson: { contains: q, mode: 'insensitive' } },
    ];
  }

  const suppliers = await prisma.supplier.findMany({
    where,
    include: {
      purchases: {
        select: { id: true, totalAmount: true, status: true, purchaseDate: true },
      },
    },
    orderBy: { name: 'asc' },
  });

  const formatted = suppliers.map((s) => {
    const receivedPurchases = s.purchases.filter((p) => p.status === 'RECEIVED');
    const totalSpent = receivedPurchases.reduce((acc, p) => acc + Number(p.totalAmount), 0);
    return {
      id: s.id,
      code: s.code,
      name: s.name,
      contactPerson: s.contactPerson,
      phone: s.phone,
      email: s.email,
      address: s.address,
      isActive: s.isActive,
      purchaseCount: s.purchases.length,
      totalSpent: Number(totalSpent.toFixed(2)),
      createdAt: s.createdAt,
    };
  });

  return sendSuccess(res, formatted);
});

const createSupplier = asyncHandler(async (req, res) => {
  const { name, contactPerson, phone, email, address } = req.body;

  if (!name || !String(name).trim()) throw new AppError('Nama pemasok wajib diisi.', 400);
  if (!phone || !String(phone).trim()) throw new AppError('Nomor telepon pemasok wajib diisi.', 400);
  if (!address || !String(address).trim()) throw new AppError('Alamat pemasok wajib diisi.', 400);

  const count = await prisma.supplier.count();
  const code = `SUP-${String(count + 1).padStart(3, '0')}`;

  const supplier = await prisma.supplier.create({
    data: {
      code,
      name: String(name).trim(),
      contactPerson: contactPerson ? String(contactPerson).trim() : null,
      phone: String(phone).trim(),
      email: email ? String(email).trim() : null,
      address: String(address).trim(),
    },
  });

  await logActivity(null, {
    userId: req.user.id,
    action: 'CREATE_SUPPLIER',
    module: 'PURCHASE',
    description: `Menambahkan data pemasok "${supplier.name}".`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, supplier, 'Data pemasok berhasil ditambahkan.', 201);
});

const updateSupplier = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { name, contactPerson, phone, email, address, isActive } = req.body;

  const existing = await prisma.supplier.findUnique({ where: { id } });
  if (!existing) throw new AppError('Pemasok tidak ditemukan.', 404);

  const updated = await prisma.supplier.update({
    where: { id },
    data: {
      ...(name !== undefined ? { name: String(name).trim() } : {}),
      ...(contactPerson !== undefined
        ? { contactPerson: contactPerson ? String(contactPerson).trim() : null }
        : {}),
      ...(phone !== undefined ? { phone: String(phone).trim() } : {}),
      ...(email !== undefined ? { email: email ? String(email).trim() : null } : {}),
      ...(address !== undefined ? { address: String(address).trim() } : {}),
      ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
    },
  });

  await logActivity(null, {
    userId: req.user.id,
    action: 'UPDATE_SUPPLIER',
    module: 'PURCHASE',
    description: `Memperbarui data pemasok "${updated.name}".`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, updated, 'Data pemasok berhasil diperbarui.');
});

const deleteSupplier = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const purchaseCount = await prisma.purchase.count({ where: { supplierId: id } });

  if (purchaseCount > 0) {
    throw new AppError(
      `Pemasok tidak dapat dihapus karena memiliki ${purchaseCount} riwayat pembelian terkait.`,
      400
    );
  }

  const deleted = await prisma.supplier.delete({ where: { id } });

  await logActivity(null, {
    userId: req.user.id,
    action: 'DELETE_SUPPLIER',
    module: 'PURCHASE',
    description: `Menghapus pemasok "${deleted.name}".`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, null, 'Pemasok berhasil dihapus.');
});

module.exports = {
  listSuppliers,
  createSupplier,
  updateSupplier,
  deleteSupplier,
};

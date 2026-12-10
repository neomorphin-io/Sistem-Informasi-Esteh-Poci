const { prisma } = require('../config/prisma');
const { AppError, sendSuccess, asyncHandler } = require('../utils/apiResponse');
const { logActivity } = require('../utils/activityLogger');

const listCustomers = asyncHandler(async (req, res) => {
  const { search } = req.query;
  const where = {};

  if (search && String(search).trim()) {
    const q = String(search).trim();
    where.OR = [
      { name: { contains: q, mode: 'insensitive' } },
      { phone: { contains: q, mode: 'insensitive' } },
      { email: { contains: q, mode: 'insensitive' } },
    ];
  }

  const customers = await prisma.customer.findMany({
    where,
    include: {
      transactions: {
        where: { status: 'COMPLETED' },
        select: { id: true, totalAmount: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  let newThisMonth = 0;

  const formatted = customers.map((c) => {
    if (new Date(c.createdAt) >= startOfMonth) newThisMonth += 1;
    const totalSpent = c.transactions.reduce((acc, t) => acc + Number(t.totalAmount), 0);
    return {
      id: c.id,
      name: c.name,
      phone: c.phone,
      email: c.email,
      address: c.address,
      notes: c.notes,
      createdAt: c.createdAt,
      transactionCount: c.transactions.length,
      totalSpent: Number(totalSpent.toFixed(2)),
      lastTransactionAt: c.transactions[0]?.createdAt || null,
    };
  });

  const topCustomers = [...formatted]
    .sort((a, b) => b.totalSpent - a.totalSpent)
    .slice(0, 5);

  return sendSuccess(res, formatted, 'Data pelanggan berhasil dimuat.', 200, {
    totalCustomers: customers.length,
    newThisMonth,
    topCustomers,
  });
});

const getCustomerById = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const customer = await prisma.customer.findUnique({
    where: { id },
    include: {
      transactions: {
        orderBy: { createdAt: 'desc' },
        include: {
          cashier: { select: { id: true, fullName: true } },
          details: true,
        },
      },
    },
  });

  if (!customer) throw new AppError('Pelanggan tidak ditemukan.', 404);

  const completed = customer.transactions.filter((t) => t.status === 'COMPLETED');
  const totalSpent = completed.reduce((acc, t) => acc + Number(t.totalAmount), 0);

  return sendSuccess(res, {
    ...customer,
    transactionCount: completed.length,
    totalSpent: Number(totalSpent.toFixed(2)),
  });
});

const createCustomer = asyncHandler(async (req, res) => {
  const { name, phone, email, address, notes } = req.body;
  if (!name || !String(name).trim()) {
    throw new AppError('Nama pelanggan wajib diisi.', 400);
  }

  const created = await prisma.customer.create({
    data: {
      name: String(name).trim(),
      phone: phone ? String(phone).trim() : null,
      email: email ? String(email).trim() : null,
      address: address ? String(address).trim() : null,
      notes: notes ? String(notes).trim() : null,
    },
  });

  await logActivity(null, {
    userId: req.user.id,
    action: 'CREATE_CUSTOMER',
    module: 'CUSTOMER',
    description: `Menambahkan data pelanggan "${created.name}".`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, created, 'Data pelanggan berhasil ditambahkan.', 201);
});

const updateCustomer = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { name, phone, email, address, notes } = req.body;

  const existing = await prisma.customer.findUnique({ where: { id } });
  if (!existing) throw new AppError('Pelanggan tidak ditemukan.', 404);

  const updated = await prisma.customer.update({
    where: { id },
    data: {
      ...(name !== undefined ? { name: String(name).trim() } : {}),
      ...(phone !== undefined ? { phone: phone ? String(phone).trim() : null } : {}),
      ...(email !== undefined ? { email: email ? String(email).trim() : null } : {}),
      ...(address !== undefined ? { address: address ? String(address).trim() : null } : {}),
      ...(notes !== undefined ? { notes: notes ? String(notes).trim() : null } : {}),
    },
  });

  await logActivity(null, {
    userId: req.user.id,
    action: 'UPDATE_CUSTOMER',
    module: 'CUSTOMER',
    description: `Memperbarui data pelanggan "${updated.name}".`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, updated, 'Data pelanggan berhasil diperbarui.');
});

const deleteCustomer = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const txCount = await prisma.transaction.count({ where: { customerId: id } });
  if (txCount > 0) {
    throw new AppError(
      `Pelanggan tidak dapat dihapus karena memiliki ${txCount} riwayat transaksi.`,
      400
    );
  }

  await prisma.customer.delete({ where: { id } });
  return sendSuccess(res, null, 'Pelanggan berhasil dihapus.');
});

module.exports = {
  listCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  deleteCustomer,
};

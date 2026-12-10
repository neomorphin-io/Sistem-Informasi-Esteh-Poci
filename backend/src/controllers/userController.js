const bcrypt = require('bcryptjs');
const { prisma } = require('../config/prisma');
const { AppError, sendSuccess, asyncHandler } = require('../utils/apiResponse');
const { logActivity } = require('../utils/activityLogger');
const { invalidateUserCache } = require('../middlewares/authMiddleware');

const listRoles = asyncHandler(async (_req, res) => {
  const roles = await prisma.role.findMany({ orderBy: { id: 'asc' } });
  return sendSuccess(res, roles);
});

const listUsers = asyncHandler(async (req, res) => {
  const { search, role, status } = req.query;

  const where = {};
  if (search && String(search).trim()) {
    const q = String(search).trim();
    where.OR = [
      { fullName: { contains: q, mode: 'insensitive' } },
      { username: { contains: q, mode: 'insensitive' } },
      { email: { contains: q, mode: 'insensitive' } },
    ];
  }
  if (role && role !== 'all') {
    where.role = { name: String(role).toUpperCase() };
  }
  if (status === 'active') where.isActive = true;
  if (status === 'inactive') where.isActive = false;

  const users = await prisma.user.findMany({
    where,
    include: {
      role: true,
      _count: { select: { transactions: true, activityLogs: true } },
    },
    orderBy: [{ isActive: 'desc' }, { createdAt: 'asc' }],
  });

  const safeUsers = users.map((u) => ({
    id: u.id,
    fullName: u.fullName,
    username: u.username,
    email: u.email,
    phone: u.phone,
    roleId: u.roleId,
    role: u.role.name,
    roleDisplayName: u.role.displayName,
    isActive: u.isActive,
    lastLoginAt: u.lastLoginAt,
    createdAt: u.createdAt,
    transactionCount: u._count.transactions,
  }));

  return sendSuccess(res, safeUsers);
});

const createUser = asyncHandler(async (req, res) => {
  const { fullName, username, email, phone, password, roleId, isActive = true } = req.body;

  if (!fullName || !username || !email || !password || !roleId) {
    throw new AppError('Nama lengkap, username, email, password, dan role wajib diisi.', 400);
  }
  if (String(password).length < 6) {
    throw new AppError('Password akun minimal 6 karakter.', 400);
  }

  const targetRole = await prisma.role.findUnique({ where: { id: Number(roleId) } });
  if (!targetRole) throw new AppError('Role pengguna tidak valid.', 400);

  if (req.user.role !== 'OWNER' && targetRole.name === 'OWNER') {
    throw new AppError('Hanya Owner yang dapat membuat akun dengan role Owner.', 403);
  }

  const passwordHash = await bcrypt.hash(String(password), 10);

  const created = await prisma.user.create({
    data: {
      fullName: String(fullName).trim(),
      username: String(username).trim().toLowerCase(),
      email: String(email).trim().toLowerCase(),
      phone: phone ? String(phone).trim() : null,
      passwordHash,
      roleId: targetRole.id,
      isActive: Boolean(isActive),
    },
    include: { role: true },
  });

  await logActivity(null, {
    userId: req.user.id,
    action: 'CREATE_USER',
    module: 'USER',
    description: `Menambahkan akun karyawan "${created.fullName}" sebagai ${created.role.displayName}.`,
    ipAddress: req.ip,
  });

  return sendSuccess(
    res,
    {
      id: created.id,
      fullName: created.fullName,
      username: created.username,
      email: created.email,
      phone: created.phone,
      roleId: created.roleId,
      role: created.role.name,
      roleDisplayName: created.role.displayName,
      isActive: created.isActive,
    },
    'Akun karyawan berhasil dibuat.',
    201
  );
});

const updateUser = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { fullName, username, email, phone, roleId, isActive, password } = req.body;

  const existing = await prisma.user.findUnique({
    where: { id },
    include: { role: true },
  });
  if (!existing) throw new AppError('Akun pengguna tidak ditemukan.', 404);

  if (req.user.role !== 'OWNER' && existing.role.name === 'OWNER') {
    throw new AppError('Admin tidak dapat mengubah akun Owner.', 403);
  }

  if (id === req.user.id && isActive === false) {
    throw new AppError('Anda tidak dapat menonaktifkan akun Anda sendiri.', 400);
  }

  const updateData = {};
  if (fullName !== undefined) updateData.fullName = String(fullName).trim();
  if (username !== undefined) updateData.username = String(username).trim().toLowerCase();
  if (email !== undefined) updateData.email = String(email).trim().toLowerCase();
  if (phone !== undefined) updateData.phone = phone ? String(phone).trim() : null;
  if (isActive !== undefined) updateData.isActive = Boolean(isActive);

  if (roleId !== undefined) {
    const newRole = await prisma.role.findUnique({ where: { id: Number(roleId) } });
    if (!newRole) throw new AppError('Role tidak valid.', 400);
    if (req.user.role !== 'OWNER' && newRole.name === 'OWNER') {
      throw new AppError('Hanya Owner yang dapat menetapkan role Owner.', 403);
    }
    updateData.roleId = newRole.id;
  }

  if (password && String(password).trim()) {
    if (String(password).length < 6) {
      throw new AppError('Password baru minimal 6 karakter.', 400);
    }
    updateData.passwordHash = await bcrypt.hash(String(password), 10);
  }

  const updated = await prisma.user.update({
    where: { id },
    data: updateData,
    include: { role: true },
  });

  invalidateUserCache(updated.id);

  await logActivity(null, {
    userId: req.user.id,
    action: 'UPDATE_USER',
    module: 'USER',
    description: `Memperbarui akun "${updated.fullName}" (${updated.role.displayName}).`,
    ipAddress: req.ip,
  });

  return sendSuccess(
    res,
    {
      id: updated.id,
      fullName: updated.fullName,
      username: updated.username,
      email: updated.email,
      phone: updated.phone,
      roleId: updated.roleId,
      role: updated.role.name,
      roleDisplayName: updated.role.displayName,
      isActive: updated.isActive,
    },
    'Data pengguna berhasil diperbarui.'
  );
});

const listActivityLogs = asyncHandler(async (req, res) => {
  const { userId, module, limit = 50 } = req.query;
  const where = {};
  if (userId && userId !== 'all') where.userId = Number(userId);
  if (module && module !== 'all') where.module = String(module).toUpperCase();

  const logs = await prisma.activityLog.findMany({
    where,
    take: Math.min(200, Number(limit) || 50),
    orderBy: { createdAt: 'desc' },
    include: {
      user: { select: { id: true, fullName: true, username: true, role: true } },
    },
  });

  return sendSuccess(res, logs);
});

module.exports = {
  listRoles,
  listUsers,
  createUser,
  updateUser,
  listActivityLogs,
};

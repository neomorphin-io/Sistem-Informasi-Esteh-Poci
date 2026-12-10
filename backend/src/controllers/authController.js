const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { prisma } = require('../config/prisma');
const { AppError, sendSuccess, asyncHandler } = require('../utils/apiResponse');
const { logActivity } = require('../utils/activityLogger');

const login = asyncHandler(async (req, res) => {
  const { identifier, username, email, password } = req.body;
  const loginKey = String(identifier || username || email || '').trim();

  if (!loginKey || !password) {
    throw new AppError('Username/email dan password wajib diisi.', 400);
  }

  const user = await prisma.user.findFirst({
    where: {
      OR: [
        { username: { equals: loginKey, mode: 'insensitive' } },
        { email: { equals: loginKey, mode: 'insensitive' } },
      ],
    },
    include: { role: true },
  });

  if (!user) {
    throw new AppError('Username/email atau password salah.', 401);
  }

  if (!user.isActive) {
    throw new AppError('Akun Anda tidak aktif. Silakan hubungi Owner atau Admin.', 403);
  }

  const isMatch = await bcrypt.compare(String(password), user.passwordHash);
  if (!isMatch) {
    throw new AppError('Username/email atau password salah.', 401);
  }

  const token = jwt.sign(
    {
      userId: user.id,
      role: user.role.name,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );

  // Tiga operasi ini saling bebas -> jalankan paralel (hemat 2 round-trip database)
  const [, , settings] = await Promise.all([
    prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
      select: { id: true },
    }),
    logActivity(null, {
      userId: user.id,
      action: 'LOGIN',
      module: 'AUTH',
      description: `${user.fullName} (${user.role.displayName}) berhasil login.`,
      ipAddress: req.ip,
    }),
    prisma.businessSetting.findFirst(),
  ]);

  return sendSuccess(
    res,
    {
      token,
      user: {
        id: user.id,
        fullName: user.fullName,
        username: user.username,
        email: user.email,
        phone: user.phone,
        role: user.role.name,
        roleDisplayName: user.role.displayName,
      },
      settings,
    },
    'Login berhasil. Selamat datang kembali!'
  );
});

const getMe = asyncHandler(async (req, res) => {
  const [user, settings] = await Promise.all([
    prisma.user.findUnique({
      where: { id: req.user.id },
      include: { role: true },
    }),
    prisma.businessSetting.findFirst(),
  ]);

  return sendSuccess(res, {
    user: {
      id: user.id,
      fullName: user.fullName,
      username: user.username,
      email: user.email,
      phone: user.phone,
      role: user.role.name,
      roleDisplayName: user.role.displayName,
      lastLoginAt: user.lastLoginAt,
    },
    settings,
  });
});

const logout = asyncHandler(async (req, res) => {
  await logActivity(null, {
    userId: req.user.id,
    action: 'LOGOUT',
    module: 'AUTH',
    description: `${req.user.fullName} keluar dari sistem.`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, null, 'Logout berhasil.');
});

const updateMyProfile = asyncHandler(async (req, res) => {
  const { fullName, email, phone, currentPassword, newPassword } = req.body;

  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  if (!user) throw new AppError('Pengguna tidak ditemukan.', 404);

  const updateData = {};
  if (fullName) updateData.fullName = String(fullName).trim();
  if (email) updateData.email = String(email).trim().toLowerCase();
  if (phone !== undefined) updateData.phone = phone ? String(phone).trim() : null;

  if (newPassword) {
    if (!currentPassword) {
      throw new AppError('Masukkan password saat ini untuk mengganti password.', 400);
    }
    const validOld = await bcrypt.compare(String(currentPassword), user.passwordHash);
    if (!validOld) {
      throw new AppError('Password saat ini tidak sesuai.', 400);
    }
    if (String(newPassword).length < 6) {
      throw new AppError('Password baru minimal 6 karakter.', 400);
    }
    updateData.passwordHash = await bcrypt.hash(String(newPassword), 10);
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: updateData,
    include: { role: true },
  });

  await logActivity(null, {
    userId: user.id,
    action: 'UPDATE_PROFILE',
    module: 'AUTH',
    description: `${updated.fullName} memperbarui profil/password akun.`,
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
      role: updated.role.name,
      roleDisplayName: updated.role.displayName,
    },
    'Profil akun berhasil diperbarui.'
  );
});

module.exports = {
  login,
  getMe,
  logout,
  updateMyProfile,
};

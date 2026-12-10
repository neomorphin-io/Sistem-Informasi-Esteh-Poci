const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { prisma } = require('../config/prisma');
const { AppError, asyncHandler } = require('../utils/apiResponse');

// Cache profil pengguna per instance (TTL pendek) agar setiap request API tidak
// perlu menembak database hanya untuk memvalidasi sesi. Perubahan status akun
// (nonaktif / ganti role) tetap berlaku paling lambat sesudah TTL habis, dan
// langsung bila diubah lewat instance yang sama (lihat invalidateUserCache).
const USER_CACHE_TTL_MS = 30 * 1000;
const userCache = new Map();

function invalidateUserCache(userId) {
  if (userId === undefined || userId === null) {
    userCache.clear();
    return;
  }
  userCache.delete(Number(userId));
}

async function loadUser(userId) {
  const cached = userCache.get(userId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.user;
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { role: true },
  });

  if (user) {
    userCache.set(userId, { user, expiresAt: Date.now() + USER_CACHE_TTL_MS });
  } else {
    userCache.delete(userId);
  }
  return user;
}

const authenticate = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AppError('Sesi autentikasi tidak ditemukan. Silakan login kembali.', 401);
  }

  const token = authHeader.split(' ')[1];
  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtSecret);
  } catch (err) {
    throw new AppError('Token sesi tidak valid atau telah kedaluwarsa. Silakan login ulang.', 401);
  }

  const user = await loadUser(decoded.userId);

  if (!user) {
    throw new AppError('Akun pengguna tidak ditemukan.', 401);
  }

  if (!user.isActive) {
    throw new AppError('Akun Anda telah dinonaktifkan. Hubungi Owner atau Admin.', 403);
  }

  req.user = {
    id: user.id,
    fullName: user.fullName,
    username: user.username,
    email: user.email,
    phone: user.phone,
    roleId: user.roleId,
    role: user.role.name,
    roleDisplayName: user.role.displayName,
  };

  next();
});

const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('Autentikasi diperlukan.', 401));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          `Akses ditolak. Peran (${req.user.roleDisplayName}) tidak memiliki izin untuk fitur ini.`,
          403
        )
      );
    }
    next();
  };
};

module.exports = {
  authenticate,
  authorizeRoles,
  invalidateUserCache,
};

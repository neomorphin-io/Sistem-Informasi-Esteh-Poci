const { normalizeDecimals } = require('../config/prisma');

class AppError extends Error {
  constructor(message, statusCode = 400, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    this.isOperational = true;
  }
}

const sendSuccess = (res, data = null, message = 'Berhasil', statusCode = 200, meta = null) => {
  const payload = {
    success: true,
    message,
    data: normalizeDecimals(data),
  };
  if (meta) {
    payload.meta = normalizeDecimals(meta);
  }
  return res.status(statusCode).json(payload);
};

const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = {
  AppError,
  sendSuccess,
  asyncHandler,
};

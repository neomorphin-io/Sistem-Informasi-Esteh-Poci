const notFoundHandler = (req, res) => {
  res.status(404).json({
    success: false,
    message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan.`,
  });
};

const errorHandler = (err, _req, res, _next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Terjadi kesalahan pada server.';
  let details = err.details || null;

  // Prisma known errors
  if (err.code === 'P2002') {
    statusCode = 409;
    const fields = err.meta?.target ? [].concat(err.meta.target).join(', ') : 'field unik';
    message = `Data dengan ${fields} tersebut sudah terdaftar. Gunakan nilai lain.`;
  } else if (err.code === 'P2003') {
    statusCode = 400;
    message = 'Data ini masih terhubung dengan entitas lain sehingga operasi tidak dapat dilanjutkan.';
  } else if (err.code === 'P2025') {
    statusCode = 404;
    message = 'Data yang diminta tidak ditemukan.';
  } else if (
    err.name === 'PrismaClientInitializationError' ||
    (typeof err.message === 'string' && err.message.includes("Can't reach database server"))
  ) {
    statusCode = 503;
    message =
      'Koneksi database PostgreSQL belum terhubung. Pastikan DATABASE_URL pada backend/.env sudah benar dan migrasi telah dijalankan.';
  } else if (err.name === 'MulterError') {
    statusCode = 400;
    message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Ukuran file gambar maksimal 4 MB.'
        : `Gagal mengunggah file: ${err.message}`;
  }

  if (statusCode >= 500 && process.env.NODE_ENV !== 'production') {
    console.error('[Server Error]', err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(details ? { details } : {}),
  });
};

module.exports = {
  notFoundHandler,
  errorHandler,
};

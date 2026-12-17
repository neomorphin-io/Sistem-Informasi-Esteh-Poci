require('dotenv').config();

const nodeEnv = process.env.NODE_ENV || 'development';
const jwtSecret = process.env.JWT_SECRET || (nodeEnv === 'production' ? '' : 'pocipos_esteh_poci_super_secret_jwt_key_2026');

if (nodeEnv === 'production' && !jwtSecret) {
  throw new Error('JWT_SECRET wajib dikonfigurasi di environment production.');
}

module.exports = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv,
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '24h',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
};

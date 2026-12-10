const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
});

/**
 * Recursively converts Prisma Decimal instances to JavaScript numbers
 * so REST API JSON payloads are clean and directly usable by frontend charts/tables.
 */
function normalizeDecimals(obj) {
  if (obj === null || obj === undefined) return obj;
  if (obj instanceof Date) return obj.toISOString();
  if (typeof obj === 'object') {
    if (typeof obj.toNumber === 'function' && obj.constructor && obj.constructor.name === 'Decimal') {
      return obj.toNumber();
    }
    if ( 's' in obj && 'e' in obj && 'd' in obj && typeof obj.toNumber === 'function') {
      return obj.toNumber();
    }
    if (Array.isArray(obj)) {
      return obj.map(normalizeDecimals);
    }
    const normalized = {};
    for (const [key, value] of Object.entries(obj)) {
      normalized[key] = normalizeDecimals(value);
    }
    return normalized;
  }
  return obj;
}

module.exports = { prisma, normalizeDecimals };

const { prisma } = require('../config/prisma');

async function logActivity(client, { userId, action, module, description, metadata = null, ipAddress = null }) {
  const db = client || prisma;
  try {
    await db.activityLog.create({
      data: {
        userId: userId || null,
        action,
        module,
        description,
        metadata: metadata || undefined,
        ipAddress,
      },
    });
  } catch (err) {
    // Do not break main flow if non-critical audit log fails outside transaction
    if (client) throw err;
    console.error('[ActivityLogger Error]', err.message);
  }
}

module.exports = { logActivity };

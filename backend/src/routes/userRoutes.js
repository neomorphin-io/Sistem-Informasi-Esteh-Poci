const express = require('express');
const userController = require('../controllers/userController');
const { prisma } = require('../config/prisma');
const { sendSuccess, asyncHandler } = require('../utils/apiResponse');
const { authenticate, authorizeRoles } = require('../middlewares/authMiddleware');

const router = express.Router();

router.use(authenticate);

// Lightweight list of cashiers for transaction history filter
router.get(
  '/cashiers',
  authorizeRoles('OWNER', 'ADMIN', 'KASIR'),
  asyncHandler(async (_req, res) => {
    const cashiers = await prisma.user.findMany({
      select: { id: true, fullName: true, username: true },
      orderBy: { fullName: 'asc' },
    });
    return sendSuccess(res, cashiers);
  })
);

router.get('/roles', authorizeRoles('OWNER', 'ADMIN'), userController.listRoles);
router.get('/activity-logs', authorizeRoles('OWNER', 'ADMIN'), userController.listActivityLogs);
router.get('/', authorizeRoles('OWNER', 'ADMIN'), userController.listUsers);
router.post('/', authorizeRoles('OWNER', 'ADMIN'), userController.createUser);
router.put('/:id', authorizeRoles('OWNER', 'ADMIN'), userController.updateUser);

module.exports = router;

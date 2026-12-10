const express = require('express');
const transactionController = require('../controllers/transactionController');
const { authenticate, authorizeRoles } = require('../middlewares/authMiddleware');

const router = express.Router();

router.use(authenticate);

router.post(
  '/check-stock',
  authorizeRoles('OWNER', 'ADMIN', 'KASIR'),
  transactionController.checkCartStock
);
router.post(
  '/',
  authorizeRoles('OWNER', 'ADMIN', 'KASIR'),
  transactionController.createTransaction
);
router.get(
  '/',
  authorizeRoles('OWNER', 'ADMIN', 'KASIR'),
  transactionController.listTransactions
);
router.get(
  '/:id',
  authorizeRoles('OWNER', 'ADMIN', 'KASIR'),
  transactionController.getTransactionById
);
router.post(
  '/:id/cancel',
  authorizeRoles('OWNER', 'ADMIN'),
  transactionController.cancelTransaction
);

module.exports = router;

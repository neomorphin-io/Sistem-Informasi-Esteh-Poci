const express = require('express');
const reportController = require('../controllers/reportController');
const { authenticate, authorizeRoles } = require('../middlewares/authMiddleware');

const router = express.Router();

router.get(
  '/',
  authenticate,
  authorizeRoles('OWNER', 'ADMIN', 'PENGELOLA_STOK'),
  reportController.getReports
);

module.exports = router;

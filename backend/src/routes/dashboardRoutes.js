const express = require('express');
const dashboardController = require('../controllers/dashboardController');
const { authenticate, authorizeRoles } = require('../middlewares/authMiddleware');

const router = express.Router();

router.get('/', authenticate, authorizeRoles('OWNER', 'ADMIN'), dashboardController.getDashboardData);

module.exports = router;

const express = require('express');
const customerController = require('../controllers/customerController');
const { authenticate, authorizeRoles } = require('../middlewares/authMiddleware');

const router = express.Router();

router.use(authenticate);

router.get('/', authorizeRoles('OWNER', 'ADMIN', 'KASIR'), customerController.listCustomers);
router.get('/:id', authorizeRoles('OWNER', 'ADMIN', 'KASIR'), customerController.getCustomerById);
router.post('/', authorizeRoles('OWNER', 'ADMIN', 'KASIR'), customerController.createCustomer);
router.put('/:id', authorizeRoles('OWNER', 'ADMIN', 'KASIR'), customerController.updateCustomer);
router.delete('/:id', authorizeRoles('OWNER', 'ADMIN'), customerController.deleteCustomer);

module.exports = router;

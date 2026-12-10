const express = require('express');
const supplierController = require('../controllers/supplierController');
const purchaseController = require('../controllers/purchaseController');
const { authenticate, authorizeRoles } = require('../middlewares/authMiddleware');

const router = express.Router();

router.use(authenticate, authorizeRoles('OWNER', 'ADMIN', 'PENGELOLA_STOK'));

// Suppliers
router.get('/suppliers', supplierController.listSuppliers);
router.post('/suppliers', supplierController.createSupplier);
router.put('/suppliers/:id', supplierController.updateSupplier);
router.delete('/suppliers/:id', supplierController.deleteSupplier);

// Purchase Orders
router.get('/', purchaseController.listPurchases);
router.post('/', purchaseController.createPurchase);
router.post('/:id/receive', purchaseController.confirmReceivePurchase);
router.post('/:id/cancel', purchaseController.cancelPurchase);

module.exports = router;

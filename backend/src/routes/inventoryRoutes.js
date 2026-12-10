const express = require('express');
const inventoryController = require('../controllers/inventoryController');
const { authenticate, authorizeRoles } = require('../middlewares/authMiddleware');

const router = express.Router();

router.use(authenticate);

router.get(
  '/ingredients',
  authorizeRoles('OWNER', 'ADMIN', 'PENGELOLA_STOK'),
  inventoryController.listIngredients
);
router.post(
  '/ingredients',
  authorizeRoles('OWNER', 'ADMIN', 'PENGELOLA_STOK'),
  inventoryController.createIngredient
);
router.put(
  '/ingredients/:id',
  authorizeRoles('OWNER', 'ADMIN', 'PENGELOLA_STOK'),
  inventoryController.updateIngredient
);
router.delete(
  '/ingredients/:id',
  authorizeRoles('OWNER', 'ADMIN'),
  inventoryController.deleteIngredient
);

router.get(
  '/movements',
  authorizeRoles('OWNER', 'ADMIN', 'PENGELOLA_STOK'),
  inventoryController.listStockMovements
);
router.post(
  '/movements',
  authorizeRoles('OWNER', 'ADMIN', 'PENGELOLA_STOK'),
  inventoryController.recordStockMovement
);

module.exports = router;

const express = require('express');
const categoryController = require('../controllers/categoryController');
const productController = require('../controllers/productController');
const { authenticate, authorizeRoles } = require('../middlewares/authMiddleware');
const { uploadImage } = require('../middlewares/uploadMiddleware');

const router = express.Router();

// Categories
router.get('/categories', authenticate, categoryController.listCategories);
router.post(
  '/categories',
  authenticate,
  authorizeRoles('OWNER', 'ADMIN'),
  categoryController.createCategory
);
router.put(
  '/categories/:id',
  authenticate,
  authorizeRoles('OWNER', 'ADMIN'),
  categoryController.updateCategory
);
router.delete(
  '/categories/:id',
  authenticate,
  authorizeRoles('OWNER', 'ADMIN'),
  categoryController.deleteCategory
);

// Products
router.get('/', authenticate, productController.listProducts);
router.get('/:id', authenticate, productController.getProductById);
router.post(
  '/',
  authenticate,
  authorizeRoles('OWNER', 'ADMIN'),
  uploadImage.single('image'),
  productController.createProduct
);
router.put(
  '/:id',
  authenticate,
  authorizeRoles('OWNER', 'ADMIN'),
  uploadImage.single('image'),
  productController.updateProduct
);
router.put(
  '/:id/recipes',
  authenticate,
  authorizeRoles('OWNER', 'ADMIN'),
  productController.updateProductRecipes
);
router.delete(
  '/:id',
  authenticate,
  authorizeRoles('OWNER', 'ADMIN'),
  productController.deleteOrArchiveProduct
);

module.exports = router;

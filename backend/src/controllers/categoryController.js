const { prisma } = require('../config/prisma');
const { AppError, sendSuccess, asyncHandler } = require('../utils/apiResponse');
const { logActivity } = require('../utils/activityLogger');

const listCategories = asyncHandler(async (_req, res) => {
  const categories = await prisma.category.findMany({
    orderBy: { name: 'asc' },
    include: {
      _count: {
        select: {
          products: { where: { isArchived: false } },
        },
      },
    },
  });

  const formatted = categories.map((c) => ({
    id: c.id,
    name: c.name,
    description: c.description,
    icon: c.icon,
    isActive: c.isActive,
    productCount: c._count.products,
    createdAt: c.createdAt,
  }));

  return sendSuccess(res, formatted);
});

const createCategory = asyncHandler(async (req, res) => {
  const { name, description, icon } = req.body;
  if (!name || !String(name).trim()) {
    throw new AppError('Nama kategori wajib diisi.', 400);
  }

  const category = await prisma.category.create({
    data: {
      name: String(name).trim(),
      description: description ? String(description).trim() : null,
      icon: icon ? String(icon).trim() : 'CupSoda',
    },
  });

  await logActivity(null, {
    userId: req.user.id,
    action: 'CREATE_CATEGORY',
    module: 'PRODUCT',
    description: `Menambahkan kategori produk "${category.name}".`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, category, 'Kategori berhasil ditambahkan.', 201);
});

const updateCategory = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { name, description, icon, isActive } = req.body;

  const existing = await prisma.category.findUnique({ where: { id } });
  if (!existing) throw new AppError('Kategori tidak ditemukan.', 404);

  const updated = await prisma.category.update({
    where: { id },
    data: {
      ...(name !== undefined ? { name: String(name).trim() } : {}),
      ...(description !== undefined ? { description: description ? String(description).trim() : null } : {}),
      ...(icon !== undefined ? { icon } : {}),
      ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
    },
  });

  await logActivity(null, {
    userId: req.user.id,
    action: 'UPDATE_CATEGORY',
    module: 'PRODUCT',
    description: `Memperbarui kategori produk "${updated.name}".`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, updated, 'Kategori berhasil diperbarui.');
});

const deleteCategory = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const productCount = await prisma.product.count({ where: { categoryId: id } });

  if (productCount > 0) {
    throw new AppError(
      `Kategori tidak dapat dihapus karena masih digunakan oleh ${productCount} produk.`,
      400
    );
  }

  const deleted = await prisma.category.delete({ where: { id } });

  await logActivity(null, {
    userId: req.user.id,
    action: 'DELETE_CATEGORY',
    module: 'PRODUCT',
    description: `Menghapus kategori "${deleted.name}".`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, null, 'Kategori berhasil dihapus.');
});

module.exports = {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
};

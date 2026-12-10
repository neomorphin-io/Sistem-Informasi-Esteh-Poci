const { prisma } = require('../config/prisma');
const { AppError, sendSuccess, asyncHandler } = require('../utils/apiResponse');
const { logActivity } = require('../utils/activityLogger');
const { calculateMaxProducible } = require('../services/recipeStockService');
const { resolveUploadedFileUrl } = require('../middlewares/uploadMiddleware');

function enrichProduct(p) {
  const maxProducible = calculateMaxProducible(p, null);
  const variantsWithStock = (p.variants || []).map((v) => ({
    ...v,
    effectivePrice: Number(p.sellingPrice) + Number(v.priceAdjustment),
    effectiveCost: Number(p.costPrice) + Number(v.costAdjustment),
    maxProducible: calculateMaxProducible(p, v),
  }));

  let stockStatus = 'IN_STOCK';
  if (!p.isAvailable || p.isArchived) {
    stockStatus = 'INACTIVE';
  } else if (maxProducible !== null && maxProducible <= 0) {
    stockStatus = 'OUT_OF_STOCK';
  } else if (maxProducible !== null && maxProducible <= 10) {
    stockStatus = 'LIMITED';
  }

  return {
    ...p,
    variants: variantsWithStock,
    maxProducible,
    stockStatus,
    hasTransactions: (p._count?.transactionDetails || 0) > 0,
    transactionCount: p._count?.transactionDetails || 0,
  };
}

const listProducts = asyncHandler(async (req, res) => {
  const { search, categoryId, status, includeArchived, forCashier } = req.query;

  const where = {};
  if (includeArchived !== 'true') {
    where.isArchived = false;
  }
  if (forCashier === 'true') {
    where.isArchived = false;
    where.isAvailable = true;
  }
  if (categoryId && categoryId !== 'all') {
    where.categoryId = Number(categoryId);
  }
  if (search && String(search).trim()) {
    const q = String(search).trim();
    where.OR = [
      { name: { contains: q, mode: 'insensitive' } },
      { sku: { contains: q, mode: 'insensitive' } },
    ];
  }

  const products = await prisma.product.findMany({
    where,
    include: {
      category: true,
      variants: {
        where: forCashier === 'true' ? { isActive: true } : undefined,
        orderBy: { priceAdjustment: 'asc' },
      },
      recipes: {
        include: { ingredient: true },
      },
      _count: {
        select: { transactionDetails: true },
      },
    },
    orderBy: [{ isArchived: 'asc' }, { name: 'asc' }],
  });

  let enriched = products.map(enrichProduct);

  if (status && status !== 'all') {
    enriched = enriched.filter((p) => p.stockStatus === status);
  }

  return sendSuccess(res, enriched);
});

const getProductById = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      category: true,
      variants: { orderBy: { priceAdjustment: 'asc' } },
      recipes: { include: { ingredient: true } },
      _count: { select: { transactionDetails: true } },
    },
  });

  if (!product) throw new AppError('Produk tidak ditemukan.', 404);
  return sendSuccess(res, enrichProduct(product));
});

const createProduct = asyncHandler(async (req, res) => {
  const {
    categoryId,
    sku,
    name,
    description,
    imageUrl,
    costPrice,
    sellingPrice,
    isAvailable = true,
    variants = [],
    recipes = [],
  } = req.body;

  if (!name || !String(name).trim()) {
    throw new AppError('Nama produk wajib diisi.', 400);
  }
  if (!categoryId) {
    throw new AppError('Kategori produk wajib dipilih.', 400);
  }

  const parsedSelling = Number(sellingPrice);
  const parsedCost = Number(costPrice || 0);
  if (Number.isNaN(parsedSelling) || parsedSelling < 0) {
    throw new AppError('Harga jual produk tidak valid.', 400);
  }
  if (Number.isNaN(parsedCost) || parsedCost < 0) {
    throw new AppError('Harga pokok produksi (HPP) tidak valid.', 400);
  }

  const parsedVariants = typeof variants === 'string' ? JSON.parse(variants) : variants;
  const parsedRecipes = typeof recipes === 'string' ? JSON.parse(recipes) : recipes;
  const uploadedPath = req.file ? resolveUploadedFileUrl(req.file) : imageUrl || null;

  const created = await prisma.$transaction(async (tx) => {
    const prod = await tx.product.create({
      data: {
        categoryId: Number(categoryId),
        sku: sku ? String(sku).trim() : null,
        name: String(name).trim(),
        description: description ? String(description).trim() : null,
        imageUrl: uploadedPath,
        costPrice: parsedCost,
        sellingPrice: parsedSelling,
        isAvailable: isAvailable === 'false' ? false : Boolean(isAvailable),
      },
    });

    if (Array.isArray(parsedVariants) && parsedVariants.length > 0) {
      for (const v of parsedVariants) {
        if (!v.name || !String(v.name).trim()) continue;
        await tx.productVariant.create({
          data: {
            productId: prod.id,
            name: String(v.name).trim(),
            priceAdjustment: Number(v.priceAdjustment || 0),
            costAdjustment: Number(v.costAdjustment || 0),
            recipeMultiplier: Number(v.recipeMultiplier || 1),
            isActive: v.isActive !== undefined ? Boolean(v.isActive) : true,
          },
        });
      }
    }

    if (Array.isArray(parsedRecipes) && parsedRecipes.length > 0) {
      for (const r of parsedRecipes) {
        if (!r.ingredientId || Number(r.quantity) <= 0) continue;
        await tx.productRecipe.create({
          data: {
            productId: prod.id,
            variantId: r.variantId ? Number(r.variantId) : null,
            ingredientId: Number(r.ingredientId),
            quantity: Number(r.quantity),
            notes: r.notes ? String(r.notes).trim() : null,
          },
        });
      }
    }

    await logActivity(tx, {
      userId: req.user.id,
      action: 'CREATE_PRODUCT',
      module: 'PRODUCT',
      description: `Menambahkan produk baru "${prod.name}".`,
      ipAddress: req.ip,
    });

    return tx.product.findUnique({
      where: { id: prod.id },
      include: {
        category: true,
        variants: true,
        recipes: { include: { ingredient: true } },
        _count: { select: { transactionDetails: true } },
      },
    });
  });

  return sendSuccess(res, enrichProduct(created), 'Produk berhasil ditambahkan.', 201);
});

const updateProduct = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = await prisma.product.findUnique({
    where: { id },
    include: { variants: true },
  });
  if (!existing) throw new AppError('Produk tidak ditemukan.', 404);

  const {
    categoryId,
    sku,
    name,
    description,
    imageUrl,
    costPrice,
    sellingPrice,
    isAvailable,
    isArchived,
    variants,
    recipes,
  } = req.body;

  const uploadedPath = req.file
    ? resolveUploadedFileUrl(req.file)
    : imageUrl !== undefined
    ? imageUrl
    : existing.imageUrl;

  const updated = await prisma.$transaction(async (tx) => {
    await tx.product.update({
      where: { id },
      data: {
        ...(categoryId !== undefined ? { categoryId: Number(categoryId) } : {}),
        ...(sku !== undefined ? { sku: sku ? String(sku).trim() : null } : {}),
        ...(name !== undefined ? { name: String(name).trim() } : {}),
        ...(description !== undefined
          ? { description: description ? String(description).trim() : null } : {}),
        imageUrl: uploadedPath,
        ...(costPrice !== undefined ? { costPrice: Number(costPrice) } : {}),
        ...(sellingPrice !== undefined ? { sellingPrice: Number(sellingPrice) } : {}),
        ...(isAvailable !== undefined
          ? { isAvailable: isAvailable === 'false' ? false : Boolean(isAvailable) }
          : {}),
        ...(isArchived !== undefined
          ? { isArchived: isArchived === 'true' ? true : Boolean(isArchived) }
          : {}),
      },
    });

    if (variants !== undefined) {
      const parsedVariants = typeof variants === 'string' ? JSON.parse(variants) : variants;
      if (Array.isArray(parsedVariants)) {
        const incomingIds = parsedVariants.filter((v) => v.id).map((v) => Number(v.id));

        // Deactivate or remove removed variants safely
        const existingVariants = await tx.productVariant.findMany({
          where: { productId: id },
          include: { _count: { select: { transactionDetails: true } } },
        });

        for (const ev of existingVariants) {
          if (!incomingIds.includes(ev.id)) {
            if (ev._count.transactionDetails > 0) {
              await tx.productVariant.update({
                where: { id: ev.id },
                data: { isActive: false },
              });
            } else {
              await tx.productVariant.delete({ where: { id: ev.id } });
            }
          }
        }

        for (const v of parsedVariants) {
          if (!v.name || !String(v.name).trim()) continue;
          if (v.id) {
            await tx.productVariant.update({
              where: { id: Number(v.id) },
              data: {
                name: String(v.name).trim(),
                priceAdjustment: Number(v.priceAdjustment || 0),
                costAdjustment: Number(v.costAdjustment || 0),
                recipeMultiplier: Number(v.recipeMultiplier || 1),
                isActive: v.isActive !== undefined ? Boolean(v.isActive) : true,
              },
            });
          } else {
            await tx.productVariant.create({
              data: {
                productId: id,
                name: String(v.name).trim(),
                priceAdjustment: Number(v.priceAdjustment || 0),
                costAdjustment: Number(v.costAdjustment || 0),
                recipeMultiplier: Number(v.recipeMultiplier || 1),
                isActive: true,
              },
            });
          }
        }
      }
    }

    if (recipes !== undefined) {
      const parsedRecipes = typeof recipes === 'string' ? JSON.parse(recipes) : recipes;
      if (Array.isArray(parsedRecipes)) {
        await tx.productRecipe.deleteMany({ where: { productId: id } });
        for (const r of parsedRecipes) {
          if (!r.ingredientId || Number(r.quantity) <= 0) continue;
          await tx.productRecipe.create({
            data: {
              productId: id,
              variantId: r.variantId ? Number(r.variantId) : null,
              ingredientId: Number(r.ingredientId),
              quantity: Number(r.quantity),
              notes: r.notes ? String(r.notes).trim() : null,
            },
          });
        }
      }
    }

    await logActivity(tx, {
      userId: req.user.id,
      action: 'UPDATE_PRODUCT',
      module: 'PRODUCT',
      description: `Memperbarui produk "${name || existing.name}".`,
      ipAddress: req.ip,
    });

    return tx.product.findUnique({
      where: { id },
      include: {
        category: true,
        variants: { orderBy: { priceAdjustment: 'asc' } },
        recipes: { include: { ingredient: true } },
        _count: { select: { transactionDetails: true } },
      },
    });
  });

  return sendSuccess(res, enrichProduct(updated), 'Produk berhasil diperbarui.');
});

const updateProductRecipes = asyncHandler(async (req, res) => {
  const productId = Number(req.params.id);
  const { recipes } = req.body;

  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) throw new AppError('Produk tidak ditemukan.', 404);

  if (!Array.isArray(recipes)) {
    throw new AppError('Daftar komposisi resep tidak valid.', 400);
  }

  const updated = await prisma.$transaction(async (tx) => {
    await tx.productRecipe.deleteMany({ where: { productId } });

    for (const r of recipes) {
      if (!r.ingredientId || Number(r.quantity) <= 0) continue;
      await tx.productRecipe.create({
        data: {
          productId,
          variantId: r.variantId ? Number(r.variantId) : null,
          ingredientId: Number(r.ingredientId),
          quantity: Number(r.quantity),
          notes: r.notes ? String(r.notes).trim() : null,
        },
      });
    }

    await logActivity(tx, {
      userId: req.user.id,
      action: 'UPDATE_RECIPE',
      module: 'PRODUCT',
      description: `Memperbarui resep bahan baku produk "${product.name}".`,
      ipAddress: req.ip,
    });

    return tx.product.findUnique({
      where: { id: productId },
      include: {
        category: true,
        variants: true,
        recipes: { include: { ingredient: true } },
        _count: { select: { transactionDetails: true } },
      },
    });
  });

  return sendSuccess(res, enrichProduct(updated), 'Resep produk berhasil disimpan.');
});

const deleteOrArchiveProduct = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const product = await prisma.product.findUnique({
    where: { id },
    include: { _count: { select: { transactionDetails: true } } },
  });

  if (!product) throw new AppError('Produk tidak ditemukan.', 404);

  if (product._count.transactionDetails > 0) {
    // Business Rule 9: Produk yang telah digunakan dalam transaksi historis tidak boleh dihapus secara permanen
    throw new AppError(
      `Produk "${product.name}" sudah tercatat dalam ${product._count.transactionDetails} riwayat transaksi sehingga tidak boleh dihapus permanen. Gunakan fitur Arsipkan / Nonaktifkan produk.`,
      400
    );
  }

  await prisma.product.delete({ where: { id } });

  await logActivity(null, {
    userId: req.user.id,
    action: 'DELETE_PRODUCT',
    module: 'PRODUCT',
    description: `Menghapus produk "${product.name}" yang belum memiliki riwayat transaksi.`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, null, 'Produk berhasil dihapus secara permanen.');
});

module.exports = {
  listProducts,
  getProductById,
  createProduct,
  updateProduct,
  updateProductRecipes,
  deleteOrArchiveProduct,
};

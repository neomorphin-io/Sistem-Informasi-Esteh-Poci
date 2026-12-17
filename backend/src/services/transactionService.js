const { prisma } = require('../config/prisma');
const { AppError } = require('../utils/apiResponse');
const { generateTransactionNumber } = require('../utils/codeGenerator');
const { logActivity } = require('../utils/activityLogger');
const { calculateUnitRecipeRequirements } = require('./recipeStockService');

async function createSaleTransaction({
  user,
  items,
  customerId = null,
  paymentMethod = 'CASH',
  amountPaid,
  discountAmount = 0,
  notes = null,
  referenceNote = null,
  ipAddress = null,
}) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new AppError('Keranjang pesanan tidak boleh kosong.', 400);
  }

  const normalizedMethod = String(paymentMethod || 'CASH').toUpperCase();
  if (!['CASH', 'QRIS'].includes(normalizedMethod)) {
    throw new AppError('Metode pembayaran tidak valid. Pilih Tunai atau QRIS.', 400);
  }

  return prisma.$transaction(async (tx) => {
    // Verify payment method setting if exists in DB
    const pmRecord = await tx.paymentMethod.findUnique({
      where: { code: normalizedMethod },
    });
    if (pmRecord && !pmRecord.isActive) {
      throw new AppError(`Metode pembayaran ${pmRecord.name} sedang dinonaktifkan.`, 400);
    }

    // Verify optional customer
    if (customerId) {
      const customer = await tx.customer.findUnique({ where: { id: Number(customerId) } });
      if (!customer) {
        throw new AppError('Data pelanggan yang dipilih tidak ditemukan.', 404);
      }
    }

    // Fetch all referenced products with variants & recipes + ingredients
    const productIds = [...new Set(items.map((i) => Number(i.productId)))];
    const products = await tx.product.findMany({
      where: { id: { in: productIds } },
      include: {
        variants: true,
        recipes: {
          include: { ingredient: true },
        },
      },
    });
    const productMap = new Map(products.map((p) => [p.id, p]));

    let subtotal = 0;
    let totalCost = 0;
    const preparedDetails = [];
    // Aggregate total ingredient usage across entire cart
    const totalIngredientNeeds = new Map();

    for (const rawItem of items) {
      const productId = Number(rawItem.productId);
      const quantity = Number(rawItem.quantity);
      const variantId = rawItem.variantId ? Number(rawItem.variantId) : null;

      if (!Number.isInteger(quantity) || quantity <= 0) {
        throw new AppError('Jumlah pesanan produk harus berupa bilangan bulat positif.', 400);
      }

      const product = productMap.get(productId);
      if (!product || product.isArchived) {
        throw new AppError(`Produk dengan ID ${productId} tidak ditemukan atau telah diarsipkan.`, 404);
      }
      if (!product.isAvailable) {
        throw new AppError(`Produk "${product.name}" sedang tidak tersedia untuk dijual.`, 400);
      }

      let selectedVariant = null;
      if (variantId) {
        selectedVariant = product.variants.find((v) => v.id === variantId && v.isActive);
        if (!selectedVariant) {
          throw new AppError(`Varian yang dipilih untuk "${product.name}" tidak valid.`, 400);
        }
      }

      const unitPrice =
        Number(product.sellingPrice) + (selectedVariant ? Number(selectedVariant.priceAdjustment) : 0);
      const unitCost =
        Number(product.costPrice) + (selectedVariant ? Number(selectedVariant.costAdjustment) : 0);

      const lineSubtotal = Number((unitPrice * quantity).toFixed(2));
      const lineCost = Number((unitCost * quantity).toFixed(2));

      subtotal = Number((subtotal + lineSubtotal).toFixed(2));
      totalCost = Number((totalCost + lineCost).toFixed(2));

      // Compute recipe snapshot for 1 unit & total usage for `quantity` units
      const unitRecipe = calculateUnitRecipeRequirements(product, selectedVariant);
      const recipeSnapshot = unitRecipe.map((r) => ({
        ingredientId: r.ingredientId,
        ingredientName: r.ingredientName,
        unit: r.unit,
        quantityPerUnit: r.quantity,
        totalQuantityUsed: Number((r.quantity * quantity).toFixed(2)),
      }));

      for (const r of recipeSnapshot) {
        const currentAgg = totalIngredientNeeds.get(r.ingredientId) || 0;
        totalIngredientNeeds.set(
          r.ingredientId,
          Number((currentAgg + r.totalQuantityUsed).toFixed(2))
        );
      }

      preparedDetails.push({
        productId: product.id,
        variantId: selectedVariant ? selectedVariant.id : null,
        productNameSnapshot: product.name,
        variantNameSnapshot: selectedVariant ? selectedVariant.name : null,
        unitCostSnapshot: unitCost,
        unitPriceSnapshot: unitPrice,
        quantity,
        subtotal: lineSubtotal,
        notes: rawItem.notes ? String(rawItem.notes).trim() : null,
        recipeSnapshot,
      });
    }

    const rawDiscount =
      discountAmount === undefined || discountAmount === null || discountAmount === ''
        ? 0
        : Number(discountAmount);
    if (!Number.isFinite(rawDiscount) || rawDiscount < 0) {
      throw new AppError('Diskon transaksi tidak valid.', 400);
    }
    const parsedDiscount = Number(rawDiscount.toFixed(2));
    if (parsedDiscount > subtotal) {
      throw new AppError('Diskon tidak boleh melebihi subtotal transaksi.', 400);
    }

    const totalAmount = Number((subtotal - parsedDiscount).toFixed(2));
    const parsedPaid =
      normalizedMethod === 'QRIS' && (amountPaid === undefined || amountPaid === null || amountPaid === '')
        ? totalAmount
        : Number(amountPaid);

    if (Number.isNaN(parsedPaid) || parsedPaid < totalAmount) {
      throw new AppError(
        `Jumlah pembayaran (Rp ${Number(parsedPaid || 0).toLocaleString('id-ID')}) kurang dari total transaksi (Rp ${totalAmount.toLocaleString('id-ID')}).`,
        400
      );
    }

    const changeAmount = Number((parsedPaid - totalAmount).toFixed(2));

    // Check ingredient stock sufficiency inside the DB transaction
    const neededIds = Array.from(totalIngredientNeeds.keys());
    const insufficientList = [];
    const currentIngredientsMap = new Map();

    if (neededIds.length > 0) {
      const dbIngredients = await tx.ingredient.findMany({
        where: { id: { in: neededIds } },
      });
      for (const ing of dbIngredients) {
        currentIngredientsMap.set(ing.id, ing);
      }

      for (const [ingId, requiredQty] of totalIngredientNeeds.entries()) {
        const ing = currentIngredientsMap.get(ingId);
        const availableQty = ing ? Number(ing.currentStock) : 0;
        if (!ing || availableQty < requiredQty) {
          insufficientList.push({
            ingredientId: ingId,
            name: ing ? ing.name : `Bahan #${ingId}`,
            unit: ing ? ing.unit : '',
            required: requiredQty,
            available: availableQty,
            shortage: Number((requiredQty - availableQty).toFixed(2)),
          });
        }
      }
    }

    if (insufficientList.length > 0) {
      const summary = insufficientList
        .map((i) => `${i.name} (butuh ${i.required} ${i.unit}, sisa ${i.available} ${i.unit})`)
        .join('; ');
      throw new AppError(
        `Stok bahan baku tidak mencukupi untuk menyelesaikan transaksi: ${summary}`,
        400,
        { insufficientIngredients: insufficientList }
      );
    }

    // Generate unique transaction number
    const transactionNumber = await generateTransactionNumber(tx);

    // Create Transaction + Details + Payment
    const createdTransaction = await tx.transaction.create({
      data: {
        transactionNumber,
        userId: user.id,
        customerId: customerId ? Number(customerId) : null,
        subtotal,
        discountAmount: parsedDiscount,
        totalAmount,
        totalCost,
        paymentMethod: normalizedMethod,
        amountPaid: parsedPaid,
        changeAmount,
        status: 'COMPLETED',
        notes: notes ? String(notes).trim() : null,
        details: {
          create: preparedDetails,
        },
        payments: {
          create: {
            paymentMethodId: pmRecord ? pmRecord.id : null,
            methodCode: normalizedMethod,
            amountPaid: parsedPaid,
            changeAmount,
            referenceNote: referenceNote ? String(referenceNote).trim() : null,
          },
        },
      },
      include: {
        cashier: { select: { id: true, fullName: true, username: true } },
        customer: true,
        details: true,
        payments: true,
      },
    });

    // Deduct stock & record stock movements atomically (batched for low latency)
    const movementRows = [];
    const updatePromises = [];

    for (const [ingId, requiredQty] of totalIngredientNeeds.entries()) {
      const ing = currentIngredientsMap.get(ingId);
      const stockBefore = Number(ing.currentStock);
      const stockAfter = Number((stockBefore - requiredQty).toFixed(2));

      updatePromises.push(
        tx.ingredient.update({
          where: { id: ingId },
          data: { currentStock: stockAfter },
        })
      );

      movementRows.push({
        ingredientId: ingId,
        userId: user.id,
        movementType: 'SALE',
        quantity: -requiredQty,
        stockBefore,
        stockAfter,
        referenceType: 'TRANSACTION',
        referenceId: transactionNumber,
        notes: `Pengurangan otomatis penjualan ${transactionNumber}`,
      });
    }

    if (updatePromises.length > 0) {
      await Promise.all(updatePromises);
    }
    if (movementRows.length > 0) {
      await tx.stockMovement.createMany({ data: movementRows });
    }

    await logActivity(tx, {
      userId: user.id,
      action: 'CREATE_TRANSACTION',
      module: 'CASHIER',
      description: `Transaksi penjualan ${transactionNumber} sebesar Rp ${totalAmount.toLocaleString('id-ID')} (${normalizedMethod}) berhasil disimpan.`,
      metadata: { transactionId: createdTransaction.id, transactionNumber, totalAmount },
      ipAddress,
    });

    return createdTransaction;
  }, { maxWait: 10000, timeout: 30000 });
}

async function cancelSaleTransaction({
  transactionId,
  user,
  cancelReason,
  restoreStock = true,
  ipAddress = null,
}) {
  if (!cancelReason || String(cancelReason).trim().length < 3) {
    throw new AppError('Alasan pembatalan transaksi wajib diisi minimal 3 karakter.', 400);
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.transaction.findUnique({
      where: { id: Number(transactionId) },
      include: { details: true },
    });

    if (!existing) {
      throw new AppError('Data transaksi tidak ditemukan.', 404);
    }
    if (existing.status === 'CANCELLED') {
      throw new AppError('Transaksi ini sudah berstatus dibatalkan.', 400);
    }

    if (restoreStock) {
      // Aggregate ingredient amounts from recipeSnapshot stored at transaction time (Rule 12)
      const restoreMap = new Map();
      for (const detail of existing.details) {
        const snapshot = Array.isArray(detail.recipeSnapshot) ? detail.recipeSnapshot : [];
        for (const item of snapshot) {
          const qtyToRestore = Number(item.totalQuantityUsed || 0);
          if (qtyToRestore > 0) {
            restoreMap.set(
              item.ingredientId,
              Number(((restoreMap.get(item.ingredientId) || 0) + qtyToRestore).toFixed(2))
            );
          }
        }
      }

      for (const [ingId, restoreQty] of restoreMap.entries()) {
        const ing = await tx.ingredient.findUnique({ where: { id: ingId } });
        if (!ing) continue;
        const stockBefore = Number(ing.currentStock);
        const stockAfter = Number((stockBefore + restoreQty).toFixed(2));

        await tx.ingredient.update({
          where: { id: ingId },
          data: { currentStock: stockAfter },
        });

        await tx.stockMovement.create({
          data: {
            ingredientId: ingId,
            userId: user.id,
            movementType: 'VOID_RESTORE',
            quantity: restoreQty,
            stockBefore,
            stockAfter,
            referenceType: 'TRANSACTION',
            referenceId: existing.transactionNumber,
            notes: `Pengembalian stok dari pembatalan transaksi ${existing.transactionNumber}: ${String(cancelReason).trim()}`,
          },
        });
      }
    }

    const updated = await tx.transaction.update({
      where: { id: existing.id },
      data: {
        status: 'CANCELLED',
        cancelReason: String(cancelReason).trim(),
        cancelledById: user.id,
        cancelledAt: new Date(),
        restoreStockOnCancel: Boolean(restoreStock),
      },
      include: {
        cashier: { select: { id: true, fullName: true, username: true } },
        cancelledBy: { select: { id: true, fullName: true, username: true } },
        customer: true,
        details: true,
        payments: true,
      },
    });

    await logActivity(tx, {
      userId: user.id,
      action: 'CANCEL_TRANSACTION',
      module: 'TRANSACTION',
      description: `Membatalkan transaksi ${existing.transactionNumber}. Alasan: ${String(cancelReason).trim()}`,
      metadata: {
        transactionId: existing.id,
        transactionNumber: existing.transactionNumber,
        restoreStock: Boolean(restoreStock),
      },
      ipAddress,
    });

    return updated;
  }, { maxWait: 10000, timeout: 30000 });
}

module.exports = {
  createSaleTransaction,
  cancelSaleTransaction,
};

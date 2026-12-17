function calculateUnitRecipeRequirements(product, selectedVariant = null) {
  const multiplier = selectedVariant ? Number(selectedVariant.recipeMultiplier || 1) : 1;
  const reqMap = new Map();

  const recipes = product.recipes || [];

  const variantHasCustomCup =
    selectedVariant &&
    recipes.some(
      (r) =>
        r.variantId === selectedVariant.id &&
        (r.ingredient?.code === 'ING-006' ||
          (r.ingredient?.name || '').toLowerCase().includes('cup'))
    );

  for (const r of recipes) {
    if (r.variantId !== null && (!selectedVariant || r.variantId !== selectedVariant.id)) {
      continue;
    }

    if (
      variantHasCustomCup &&
      r.variantId === null &&
      (r.ingredient?.code === 'ING-005' ||
        (r.ingredient?.name || '').toLowerCase().includes('cup poci regular'))
    ) {
      continue;
    }

    const baseQty = Number(r.quantity);
    const isFixedPackaging = r.ingredient?.unit === 'pcs';
    const effectiveQty =
      r.variantId === null
        ? isFixedPackaging
          ? baseQty
          : Number((baseQty * multiplier).toFixed(2))
        : baseQty;
    if (effectiveQty <= 0) continue;

    const existing = reqMap.get(r.ingredientId);
    if (existing) {
      existing.quantity = Number((existing.quantity + effectiveQty).toFixed(2));
    } else {
      reqMap.set(r.ingredientId, {
        ingredientId: r.ingredientId,
        ingredientName: r.ingredient?.name || `Bahan #${r.ingredientId}`,
        unit: r.ingredient?.unit || '',
        quantity: effectiveQty,
      });
    }
  }

  return Array.from(reqMap.values());
}

function calculateMaxProducible(product, selectedVariant = null) {
  const requirements = calculateUnitRecipeRequirements(product, selectedVariant);
  if (requirements.length === 0) {
    return null;
  }

  let minPortions = Infinity;
  const stockLookup = new Map();
  for (const r of product.recipes || []) {
    if (r.ingredient) {
      stockLookup.set(r.ingredientId, Number(r.ingredient.currentStock));
    }
  }

  for (const item of requirements) {
    const available = stockLookup.has(item.ingredientId) ? stockLookup.get(item.ingredientId) : 0;
    const possible = Math.floor(available / item.quantity);
    if (possible < minPortions) {
      minPortions = possible;
    }
  }

  return Number.isFinite(minPortions) ? Math.max(0, minPortions) : null;
}

module.exports = {
  calculateUnitRecipeRequirements,
  calculateMaxProducible,
};

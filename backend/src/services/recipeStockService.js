/**
 * Calculates required ingredients for 1 unit of (product, selectedVariant).
 * - Recipes with variantId === null apply as base recipe * (variant?.recipeMultiplier || 1)
 * - Recipes with variantId === selectedVariant.id apply directly for that variant
 */
function calculateUnitRecipeRequirements(product, selectedVariant = null) {
  const multiplier = selectedVariant ? Number(selectedVariant.recipeMultiplier || 1) : 1;
  const reqMap = new Map();

  const recipes = product.recipes || [];
  for (const r of recipes) {
    if (r.variantId !== null && (!selectedVariant || r.variantId !== selectedVariant.id)) {
      continue;
    }
    const baseQty = Number(r.quantity);
    const effectiveQty = r.variantId === null ? Number((baseQty * multiplier).toFixed(2)) : baseQty;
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

/**
 * Calculates how many portions of a product (base or specific variant) can be produced
 * given current ingredient stocks. Returns null if product has no recipe configured.
 */
function calculateMaxProducible(product, selectedVariant = null) {
  const requirements = calculateUnitRecipeRequirements(product, selectedVariant);
  if (requirements.length === 0) {
    return null; // No recipe constraints defined yet
  }

  let minPortions = Infinity;
  for (const req of product.recipes || []) {
    if (req.variantId !== null && (!selectedVariant || req.variantId !== selectedVariant.id)) {
      continue;
    }
  }

  // Build map of currentStock from attached ingredient objects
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

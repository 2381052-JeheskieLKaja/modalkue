import test from "node:test";
import assert from "node:assert/strict";
import {
  isValidEntityId,
  SCHEMA_LIMITS,
  validateIngredientDraft,
  validateRecipeDraft,
} from "./lib/validation";

test("Dirty Dozen validation guards reject oversized, empty, out-of-range, and poisoned inputs", () => {
  // 1. Invalid / poisoned IDs
  assert.equal(isValidEntityId("bad$id"), false);
  assert.equal(isValidEntityId("a".repeat(129)), false);
  assert.equal(isValidEntityId("rec_brownies-1"), true);

  // 2. Empty / oversized ingredient name & negative price
  const badIng = validateIngredientDraft({
    name: "x".repeat(SCHEMA_LIMITS.INGREDIENT_NAME_MAX + 1),
    category: "Bahan Utama",
    purchaseQty: "0",
    purchaseUnit: "gram",
    purchasePrice: "-500",
  });
  assert.equal(badIng.ok, false);

  // 3. Valid ingredient passes
  const goodIng = validateIngredientDraft({
    name: "Mentega Wisman",
    category: "Bahan Utama",
    purchaseQty: "200",
    purchaseUnit: "gram",
    purchasePrice: "45000",
  });
  assert.equal(goodIng.ok, true);

  // 4. Out-of-range targetMargin (> 95), empty items, or zero-qty item rejected
  const badMargin = validateRecipeDraft({
    name: "Kue Lapis",
    yieldQty: "1",
    yieldUnit: "loyang",
    yieldNote: "",
    targetMargin: "99",
    sellingPrice: "100000",
    packagingPerUnit: "2500",
    energyCost: "5000",
    items: [{ id: "item_1", ingredientId: "ing_telur", qty: "100" }],
  });
  assert.equal(badMargin.ok, false);

  const zeroQtyItem = validateRecipeDraft({
    name: "Kue Lapis",
    yieldQty: "1",
    yieldUnit: "loyang",
    yieldNote: "",
    targetMargin: "35",
    sellingPrice: "100000",
    packagingPerUnit: "2500",
    energyCost: "5000",
    items: [{ id: "item_1", ingredientId: "ing_telur", qty: "0" }],
  });
  assert.equal(zeroQtyItem.ok, false);

  const duplicateItem = validateRecipeDraft({
    name: "Kue Lapis",
    yieldQty: "1",
    yieldUnit: "loyang",
    yieldNote: "",
    targetMargin: "35",
    sellingPrice: "100000",
    packagingPerUnit: "2500",
    energyCost: "5000",
    items: [
      { id: "item_1", ingredientId: "ing_telur", qty: "100" },
      { id: "item_2", ingredientId: "ing_telur", qty: "50" },
    ],
  });
  assert.equal(duplicateItem.ok, false);

  const goodRecipe = validateRecipeDraft({
    name: "Kue Lapis Legit",
    yieldQty: "1",
    yieldUnit: "loyang",
    yieldNote: "Ukuran 20x20",
    targetMargin: "35",
    sellingPrice: "150000",
    packagingPerUnit: "5000",
    energyCost: "10000",
    items: [{ id: "item_1", ingredientId: "ing_telur", qty: "300" }],
  });
  assert.equal(goodRecipe.ok, true);
});

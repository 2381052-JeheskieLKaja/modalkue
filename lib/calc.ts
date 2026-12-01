import type {
  BaseUnit,
  Ingredient,
  MarginStatus,
  Recipe,
  RecipeCost,
  Unit,
} from "./types";

const UNIT_MAP: Record<Unit, { base: BaseUnit; factor: number }> = {
  kg: { base: "gram", factor: 1000 },
  gram: { base: "gram", factor: 1 },
  liter: { base: "ml", factor: 1000 },
  ml: { base: "ml", factor: 1 },
  pcs: { base: "pcs", factor: 1 },
  tabung: { base: "tabung", factor: 1 },
  menit: { base: "menit", factor: 1 },
};

export const PURCHASE_UNITS: Unit[] = [
  "kg",
  "gram",
  "liter",
  "ml",
  "pcs",
  "tabung",
  "menit",
];

export function baseUnitOf(unit: Unit): BaseUnit {
  return UNIT_MAP[unit].base;
}

/** Factor to convert purchaseUnit → base unit (e.g. kg → 1000 gram). */
export function unitFactorOf(unit: Unit): number {
  return UNIT_MAP[unit].factor;
}

export function baseQtyOf(ingredient: Ingredient): number {
  return ingredient.purchaseQty * UNIT_MAP[ingredient.purchaseUnit].factor;
}

export function pricePerBaseOf(ingredient: Ingredient): number {
  const qty = baseQtyOf(ingredient);
  if (!qty || qty <= 0) return 0;
  return ingredient.purchasePrice / qty;
}

export function roundTo500(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.max(500, Math.ceil(value / 500) * 500);
}

export function computeRecipe(
  recipe: Recipe,
  ingredients: Ingredient[],
  priceOverrides?: Record<string, number>,
): RecipeCost {
  const map = new Map(ingredients.map((ingredient) => [ingredient.id, ingredient]));
  const yieldQty = recipe.yieldQty > 0 ? recipe.yieldQty : 1;

  let ingredientCost = 0;
  for (const item of recipe.items) {
    const ingredient = map.get(item.ingredientId);
    if (!ingredient) continue;
    const unitPrice =
      priceOverrides?.[ingredient.id] ?? pricePerBaseOf(ingredient);
    ingredientCost += item.qty * unitPrice;
  }

  const totalModal = ingredientCost + Math.max(0, recipe.energyCost);
  const packagingTotal =
    Math.max(0, recipe.packagingPerUnit) * yieldQty;
  const hppBatch = totalModal + packagingTotal;
  const hppPerUnit = hppBatch / yieldQty;
  const revenueBatch = recipe.sellingPrice * yieldQty;
  const profitBatch = revenueBatch - hppBatch;
  const profitPerUnit = profitBatch / yieldQty;
  const margin =
    recipe.sellingPrice > 0
      ? ((recipe.sellingPrice - hppPerUnit) / recipe.sellingPrice) * 100
      : 0;

  const target = Math.min(95, Math.max(1, recipe.targetMargin));
  const suggestedPrice = roundTo500(hppPerUnit / (1 - target / 100));

  return {
    ingredientCost,
    packagingTotal,
    totalModal,
    hppBatch,
    hppPerUnit,
    revenueBatch,
    profitBatch,
    profitPerUnit,
    margin,
    suggestedPrice,
    status: marginStatus(
      margin,
      recipe.targetMargin,
      hppPerUnit,
      recipe.sellingPrice,
    ),
  };
}

export function marginStatus(
  margin: number,
  targetMargin: number,
  hpp: number,
  sellingPrice: number,
): MarginStatus {
  // KRITIS hanya jika benar-benar rugi (HPP melebihi harga jual)
  if (sellingPrice <= 0 || hpp > sellingPrice) return "KRITIS";
  // MENIPIS jika margin di bawah 15% atau di bawah target
  if (margin < 15 || margin < targetMargin) return "MENIPIS";
  return "AMAN";
}

export function recipesUsingIngredient(
  recipes: Recipe[],
  ingredientId: string,
): Recipe[] {
  return recipes.filter((recipe) =>
    recipe.items.some((item) => item.ingredientId === ingredientId),
  );
}

export function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

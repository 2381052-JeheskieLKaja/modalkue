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

export function parseInputNumber(value: string | number): number {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0;
  }
  const trimmed = value.trim();
  if (!trimmed) return 0;
  const normalized = trimmed.replace(",", ".");
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function baseUnitOf(unit: Unit): BaseUnit {
  return UNIT_MAP[unit].base;
}

/** Factor to convert purchaseUnit → base unit (e.g. kg → 1000 gram). */
export function unitFactorOf(unit: Unit): number {
  return UNIT_MAP[unit].factor;
}

export function baseQtyOf(ingredient: Ingredient): number {
  const qty = Math.max(0, ingredient.purchaseQty);
  return qty * UNIT_MAP[ingredient.purchaseUnit].factor;
}

export function pricePerBaseOf(ingredient: Ingredient): number {
  const qty = baseQtyOf(ingredient);
  const price = Math.max(0, ingredient.purchasePrice);
  if (!qty || qty <= 0) return 0;
  return price / qty;
}

export function roundTo500(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.max(500, Math.ceil(value / 500) * 500);
}

export function suggestPriceForTarget(
  hppPerUnit: number,
  targetMargin: number,
): number {
  if (!Number.isFinite(hppPerUnit) || hppPerUnit <= 0) return 0;
  const target = Math.min(95, Math.max(1, targetMargin));
  return roundTo500(hppPerUnit / (1 - target / 100));
}

export function computeRecipe(
  recipe: Recipe,
  ingredients: Ingredient[],
  priceOverrides?: Record<string, number>,
): RecipeCost {
  const map = new Map(ingredients.map((ingredient) => [ingredient.id, ingredient]));
  const yieldQty =
    Number.isFinite(recipe.yieldQty) && recipe.yieldQty > 0 ? recipe.yieldQty : 1;
  const sellingPrice =
    Number.isFinite(recipe.sellingPrice) && recipe.sellingPrice > 0
      ? recipe.sellingPrice
      : 0;
  const energyCost =
    Number.isFinite(recipe.energyCost) && recipe.energyCost > 0
      ? recipe.energyCost
      : 0;
  const packagingPerUnit =
    Number.isFinite(recipe.packagingPerUnit) && recipe.packagingPerUnit > 0
      ? recipe.packagingPerUnit
      : 0;

  let ingredientCost = 0;
  for (const item of recipe.items) {
    const ingredient = map.get(item.ingredientId);
    if (!ingredient) continue;
    const itemQty = Number.isFinite(item.qty) && item.qty > 0 ? item.qty : 0;
    const unitPrice = Math.max(
      0,
      priceOverrides?.[ingredient.id] ?? pricePerBaseOf(ingredient),
    );
    ingredientCost += itemQty * unitPrice;
  }

  const totalModal = ingredientCost + energyCost;
  const packagingTotal = packagingPerUnit * yieldQty;
  const hppBatch = totalModal + packagingTotal;
  const hppPerUnit = hppBatch / yieldQty;
  const revenueBatch = sellingPrice * yieldQty;
  const profitBatch = revenueBatch - hppBatch;
  const profitPerUnit = profitBatch / yieldQty;
  const margin =
    sellingPrice > 0 ? ((sellingPrice - hppPerUnit) * 100) / sellingPrice : 0;

  const suggestedPrice = suggestPriceForTarget(hppPerUnit, recipe.targetMargin);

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
      sellingPrice,
    ),
  };
}

export function marginStatus(
  margin: number,
  targetMargin: number,
  hpp: number,
  sellingPrice: number,
): MarginStatus {
  // KRITIS hanya jika harga jual belum diisi/0 atau benar-benar rugi (HPP melebihi harga jual)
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

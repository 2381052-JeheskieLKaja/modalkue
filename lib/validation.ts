import { PURCHASE_UNITS, parseInputNumber } from "./calc";
import type { Category, Ingredient, Recipe, Unit } from "./types";

/**
 * Validation constants synchronized verbatim with firebase-blueprint.json
 * and firestore.rules volumetric boundaries.
 */
export const SCHEMA_LIMITS = {
  ID_MAX_LENGTH: 128,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  INGREDIENT_NAME_MIN: 1,
  INGREDIENT_NAME_MAX: 120,
  PURCHASE_QTY_MAX: 10_000_000,
  PRICE_MAX: 1_000_000_000,
  RECIPE_NAME_MIN: 1,
  RECIPE_NAME_MAX: 120,
  YIELD_QTY_MAX: 100_000,
  YIELD_UNIT_MIN: 1,
  YIELD_UNIT_MAX: 40,
  YIELD_NOTE_MAX: 200,
  TARGET_MARGIN_MIN: 1,
  TARGET_MARGIN_MAX: 95,
  PACKAGING_MAX: 100_000_000,
  ENERGY_COST_MAX: 100_000_000,
  RECIPE_ITEMS_MIN: 1,
  RECIPE_ITEMS_MAX: 60,
  HISTORY_SUMMARY_MAX: 300,
  HISTORY_SNAPSHOTS_MAX: 50,
} as const;

export const VALID_CATEGORIES: readonly Category[] = [
  "Bahan Utama",
  "Kemasan",
  "Energi/Operasional",
];

export interface IngredientDraftInput {
  name: string;
  category: string;
  purchaseQty: string | number;
  purchaseUnit: string;
  purchasePrice: string | number;
}

export interface RecipeItemDraftInput {
  id: string;
  ingredientId: string;
  qty: string | number;
}

export interface RecipeDraftInput {
  name: string;
  yieldQty: string | number;
  yieldUnit: string;
  yieldNote: string;
  targetMargin: string | number;
  sellingPrice: string | number;
  packagingPerUnit: string | number;
  energyCost: string | number;
  items: RecipeItemDraftInput[];
}

export function isValidEntityId(id: string): boolean {
  return (
    typeof id === "string" &&
    id.length >= 1 &&
    id.length <= SCHEMA_LIMITS.ID_MAX_LENGTH &&
    SCHEMA_LIMITS.ID_PATTERN.test(id)
  );
}

export function validateIngredientDraft(
  draft: IngredientDraftInput,
): { ok: true; value: Omit<Ingredient, "id" | "updatedAt" | "createdAt"> } | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const name = draft.name.trim();
  const qty = parseInputNumber(draft.purchaseQty);
  const price = parseInputNumber(draft.purchasePrice);

  if (!name) {
    errors.name = "Nama bahan wajib diisi.";
  } else if (name.length > SCHEMA_LIMITS.INGREDIENT_NAME_MAX) {
    errors.name = `Nama bahan maksimal ${SCHEMA_LIMITS.INGREDIENT_NAME_MAX} karakter.`;
  }

  if (!VALID_CATEGORIES.includes(draft.category as Category)) {
    errors.category = "Pilih kategori bahan yang valid.";
  }

  if (
    String(draft.purchaseQty).trim() === "" ||
    !Number.isFinite(qty) ||
    qty <= 0
  ) {
    errors.purchaseQty = "Jumlah beli harus lebih dari 0.";
  } else if (qty > SCHEMA_LIMITS.PURCHASE_QTY_MAX) {
    errors.purchaseQty = "Jumlah beli terlalu besar.";
  }

  if (!PURCHASE_UNITS.includes(draft.purchaseUnit as Unit)) {
    errors.purchaseUnit = "Satuan beli tidak valid.";
  }

  if (
    String(draft.purchasePrice).trim() === "" ||
    !Number.isFinite(price) ||
    price < 0
  ) {
    errors.purchasePrice = "Harga beli harus 0 atau lebih.";
  } else if (price > SCHEMA_LIMITS.PRICE_MAX) {
    errors.purchasePrice = "Harga beli melebihi batas maksimal.";
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      name: name.slice(0, SCHEMA_LIMITS.INGREDIENT_NAME_MAX),
      category: draft.category as Category,
      purchaseQty: qty,
      purchaseUnit: draft.purchaseUnit as Unit,
      purchasePrice: price,
    },
  };
}

export function validateRecipeDraft(
  draft: RecipeDraftInput,
): {
  ok: true;
  value: Omit<Recipe, "id" | "prevHpp" | "createdAt" | "updatedAt">;
} | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  const name = draft.name.trim();
  const yieldQty = parseInputNumber(draft.yieldQty);
  const yieldUnit = draft.yieldUnit.trim();
  const yieldNote = draft.yieldNote.trim();
  const targetMargin = parseInputNumber(draft.targetMargin);
  const sellingPriceRaw = String(draft.sellingPrice).trim();
  const sellingPrice = parseInputNumber(draft.sellingPrice);
  const packagingPerUnit = parseInputNumber(draft.packagingPerUnit);
  const energyCost = parseInputNumber(draft.energyCost);

  if (!name) {
    errors.name = "Nama produk wajib diisi.";
  } else if (name.length > SCHEMA_LIMITS.RECIPE_NAME_MAX) {
    errors.name = `Nama produk maksimal ${SCHEMA_LIMITS.RECIPE_NAME_MAX} karakter.`;
  }

  if (
    String(draft.yieldQty).trim() === "" ||
    !Number.isFinite(yieldQty) ||
    yieldQty <= 0
  ) {
    errors.yieldQty = "Jumlah unit jual harus lebih dari 0.";
  } else if (yieldQty > SCHEMA_LIMITS.YIELD_QTY_MAX) {
    errors.yieldQty = "Jumlah unit jual terlalu besar.";
  }

  if (!yieldUnit) {
    errors.yieldUnit = "Satuan jual wajib diisi (contoh: loyang, box, pcs).";
  } else if (yieldUnit.length > SCHEMA_LIMITS.YIELD_UNIT_MAX) {
    errors.yieldUnit = `Satuan jual maksimal ${SCHEMA_LIMITS.YIELD_UNIT_MAX} karakter.`;
  }

  if (yieldNote.length > SCHEMA_LIMITS.YIELD_NOTE_MAX) {
    errors.yieldNote = `Catatan maksimal ${SCHEMA_LIMITS.YIELD_NOTE_MAX} karakter.`;
  }

  if (
    String(draft.targetMargin).trim() === "" ||
    !Number.isFinite(targetMargin) ||
    targetMargin < SCHEMA_LIMITS.TARGET_MARGIN_MIN ||
    targetMargin > SCHEMA_LIMITS.TARGET_MARGIN_MAX
  ) {
    errors.targetMargin = `Target margin harus antara ${SCHEMA_LIMITS.TARGET_MARGIN_MIN}–${SCHEMA_LIMITS.TARGET_MARGIN_MAX}%.`;
  }

  if (sellingPriceRaw !== "" && sellingPrice < 0) {
    errors.sellingPrice = "Harga jual tidak boleh negatif.";
  } else if (sellingPrice > SCHEMA_LIMITS.PRICE_MAX) {
    errors.sellingPrice = "Harga jual melebihi batas maksimal.";
  }

  if (packagingPerUnit < 0 || packagingPerUnit > SCHEMA_LIMITS.PACKAGING_MAX) {
    errors.packagingPerUnit = "Biaya kemasan tidak valid (harus 0 atau lebih).";
  }

  if (energyCost < 0 || energyCost > SCHEMA_LIMITS.ENERGY_COST_MAX) {
    errors.energyCost = "Biaya gas/listrik tidak valid (harus 0 atau lebih).";
  }

  if (draft.items.length === 0) {
    errors.items = "Tambahkan minimal satu bahan baku ke komposisi resep.";
  } else if (draft.items.length > SCHEMA_LIMITS.RECIPE_ITEMS_MAX) {
    errors.items = `Maksimal ${SCHEMA_LIMITS.RECIPE_ITEMS_MAX} bahan per resep.`;
  } else {
    const seen = new Set<string>();
    for (const item of draft.items) {
      const qty = parseInputNumber(item.qty);
      if (!isValidEntityId(item.ingredientId)) {
        errors.items = "Ada baris bahan yang belum dipilih dengan benar.";
        break;
      }
      if (seen.has(item.ingredientId)) {
        errors.items = "Setiap bahan hanya boleh dimasukkan satu kali per resep.";
        break;
      }
      seen.add(item.ingredientId);
      if (!Number.isFinite(qty) || qty <= 0 || qty > SCHEMA_LIMITS.PURCHASE_QTY_MAX) {
        errors.items = "Semua bahan di komposisi harus memiliki takaran lebih dari 0.";
        break;
      }
    }
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      name: name.slice(0, SCHEMA_LIMITS.RECIPE_NAME_MAX),
      yieldQty,
      yieldUnit: yieldUnit.slice(0, SCHEMA_LIMITS.YIELD_UNIT_MAX),
      yieldNote: yieldNote.slice(0, SCHEMA_LIMITS.YIELD_NOTE_MAX),
      targetMargin,
      sellingPrice: Math.max(0, sellingPrice),
      packagingPerUnit: Math.max(0, packagingPerUnit),
      energyCost: Math.max(0, energyCost),
      items: draft.items.slice(0, SCHEMA_LIMITS.RECIPE_ITEMS_MAX).map((item) => ({
        id: isValidEntityId(item.id) ? item.id : `item_${Date.now()}`,
        ingredientId: item.ingredientId,
        qty: parseInputNumber(item.qty),
      })),
    },
  };
}

import type { AppData } from "./types";

export const STORAGE_KEY = "modalkue:data:v1";
export const DATA_VERSION = 1;

// Fixed timestamp keeps the seed deterministic during prerender.
const SEED_TIMESTAMP = "2026-11-28T08:00:00.000Z";

export function createSeedData(now = SEED_TIMESTAMP): AppData {
  return {
    version: DATA_VERSION,
    ingredients: [
      {
        id: "ing_telur",
        name: "Telur Ayam Negeri",
        category: "Bahan Utama",
        purchaseQty: 1000,
        purchaseUnit: "gram",
        purchasePrice: 28000,
        updatedAt: now,
      },
      {
        id: "ing_tepung",
        name: "Tepung Terigu Protein Sedang",
        category: "Bahan Utama",
        purchaseQty: 1000,
        purchaseUnit: "gram",
        purchasePrice: 13500,
        updatedAt: now,
      },
      {
        id: "ing_mentega",
        name: "Mentega / Butter Blend",
        category: "Bahan Utama",
        purchaseQty: 200,
        purchaseUnit: "gram",
        purchasePrice: 16000,
        updatedAt: now,
      },
      {
        id: "ing_gula",
        name: "Gula Pasir",
        category: "Bahan Utama",
        purchaseQty: 1000,
        purchaseUnit: "gram",
        purchasePrice: 17500,
        updatedAt: now,
      },
      {
        id: "ing_dcc",
        name: "Dark Cooking Chocolate (DCC)",
        category: "Bahan Utama",
        purchaseQty: 250,
        purchaseUnit: "gram",
        purchasePrice: 22500,
        updatedAt: now,
      },
      {
        id: "ing_coklat_bubuk",
        name: "Cokelat Bubuk",
        category: "Bahan Utama",
        purchaseQty: 100,
        purchaseUnit: "gram",
        purchasePrice: 12000,
        updatedAt: now,
      },
      {
        id: "ing_gas",
        name: "Gas LPG 3 kg",
        category: "Energi/Operasional",
        purchaseQty: 720,
        purchaseUnit: "menit",
        purchasePrice: 22000,
        updatedAt: now,
      },
      {
        id: "ing_dus",
        name: "Dus Kue Kraft + Kertas Roti",
        category: "Kemasan",
        purchaseQty: 1,
        purchaseUnit: "pcs",
        purchasePrice: 2500,
        updatedAt: now,
      },
    ],
    recipes: [
      {
        id: "rec_brownies",
        name: "Brownies Panggang Sekat 20x20",
        yieldQty: 1,
        yieldUnit: "loyang",
        yieldNote: "25 potong",
        targetMargin: 35,
        sellingPrice: 65000,
        packagingPerUnit: 2500,
        energyCost: 0,
        items: [
          { id: "item_b1", ingredientId: "ing_dcc", qty: 200 },
          { id: "item_b2", ingredientId: "ing_mentega", qty: 150 },
          { id: "item_b3", ingredientId: "ing_gula", qty: 180 },
          { id: "item_b4", ingredientId: "ing_telur", qty: 200 },
          { id: "item_b5", ingredientId: "ing_tepung", qty: 100 },
          { id: "item_b6", ingredientId: "ing_coklat_bubuk", qty: 20 },
          { id: "item_b7", ingredientId: "ing_gas", qty: 30 },
        ],
        prevHpp: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: "rec_bolu",
        name: "Bolu Tape Keju Klasik",
        yieldQty: 1,
        yieldUnit: "loyang",
        yieldNote: "1 loyang tulban",
        targetMargin: 35,
        sellingPrice: 55000,
        packagingPerUnit: 2500,
        energyCost: 0,
        items: [
          { id: "item_t1", ingredientId: "ing_telur", qty: 250 },
          { id: "item_t2", ingredientId: "ing_tepung", qty: 250 },
          { id: "item_t3", ingredientId: "ing_gula", qty: 200 },
          { id: "item_t4", ingredientId: "ing_mentega", qty: 150 },
          { id: "item_t5", ingredientId: "ing_gas", qty: 40 },
        ],
        prevHpp: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: "rec_snackbox",
        name: "Paket Snack Box (Isi 3 Kue + Air)",
        yieldQty: 1,
        yieldUnit: "box",
        yieldNote: "isi 3 kue + air mineral",
        targetMargin: 30,
        sellingPrice: 15000,
        packagingPerUnit: 2500,
        energyCost: 0,
        items: [
          { id: "item_s1", ingredientId: "ing_telur", qty: 60 },
          { id: "item_s2", ingredientId: "ing_tepung", qty: 80 },
          { id: "item_s3", ingredientId: "ing_gula", qty: 50 },
          { id: "item_s4", ingredientId: "ing_mentega", qty: 40 },
          { id: "item_s5", ingredientId: "ing_dcc", qty: 30 },
          { id: "item_s6", ingredientId: "ing_coklat_bubuk", qty: 15 },
          { id: "item_s7", ingredientId: "ing_gas", qty: 20 },
        ],
        prevHpp: null,
        createdAt: now,
        updatedAt: now,
      },
    ],
  };
}

export function normalizeData(value: unknown): AppData | null {
  if (!value || typeof value !== "object") return null;
  const data = value as Partial<AppData>;
  if (!Array.isArray(data.ingredients) || !Array.isArray(data.recipes)) {
    return null;
  }
  return {
    version: DATA_VERSION,
    ingredients: data.ingredients,
    recipes: data.recipes,
  };
}

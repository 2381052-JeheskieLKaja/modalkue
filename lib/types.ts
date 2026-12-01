export type Unit = "kg" | "gram" | "liter" | "ml" | "pcs" | "tabung" | "menit";

export type BaseUnit = "gram" | "ml" | "pcs" | "tabung" | "menit";

export type Category = "Bahan Utama" | "Kemasan" | "Energi/Operasional";

export type MarginStatus = "AMAN" | "MENIPIS" | "KRITIS";

export interface Ingredient {
  id: string;
  name: string;
  category: Category;
  purchaseQty: number;
  purchaseUnit: Unit;
  purchasePrice: number;
  createdAt?: string;
  updatedAt: string;
}

export interface RecipeItem {
  id: string;
  ingredientId: string;
  qty: number;
}

export interface Recipe {
  id: string;
  name: string;
  yieldQty: number;
  yieldUnit: string;
  yieldNote: string;
  targetMargin: number;
  sellingPrice: number;
  packagingPerUnit: number;
  energyCost: number;
  items: RecipeItem[];
  prevHpp: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface CalculationSnapshot {
  recipeId: string;
  recipeName: string;
  beforeHpp: number;
  afterHpp: number;
  beforeMargin: number;
  afterMargin: number;
}

export interface CalculationHistoryEntry {
  id: string;
  source: "manual" | "simulasi" | "api";
  summary: string;
  changedIngredients: number;
  affectedRecipes: number;
  snapshots: CalculationSnapshot[];
  createdAt: string;
}

export interface AppData {
  version: number;
  ingredients: Ingredient[];
  recipes: Recipe[];
}

export interface RecipeCost {
  ingredientCost: number;
  packagingTotal: number;
  totalModal: number;
  hppBatch: number;
  hppPerUnit: number;
  revenueBatch: number;
  profitBatch: number;
  profitPerUnit: number;
  margin: number;
  suggestedPrice: number;
  status: MarginStatus;
}

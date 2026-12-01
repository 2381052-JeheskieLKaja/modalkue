import { PURCHASE_UNITS, unitFactorOf } from "./calc";
import type { Ingredient, Unit } from "./types";

export const PRICE_SYNC_KEY = "modalkue:price-sync:v1";
export const PRICE_AUTO_KEY = "modalkue:price-auto:v1";

export type PriceSource = "api" | "simulasi";

export interface PriceSyncState {
  lastSyncDate: string;
  syncedAt: string;
  source: PriceSource;
  changed: number;
  error?: string;
}

export interface MarketPriceEntry {
  ingredientId?: string;
  name?: string;
  price: number;
  unit?: string;
}

export function localDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function normalizeName(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

const SYNONYMS: Record<string, string> = {
  chocolate: "cokelat",
  butter: "mentega",
  egg: "telur",
  sugar: "gula",
  flour: "terigu",
  wheat: "terigu",
  chicken: "ayam",
};

const STOPWORDS = new Set([
  "dan",
  "atau",
  "the",
  "of",
  "with",
  "ras",
  "segar",
  "negeri",
  "lokal",
  "premium",
  "kualitas",
  "ukuran",
  "sedang",
  "curah",
  "kemasan",
  "bermerek",
  "protein",
  "kg",
  "gram",
  "liter",
  "ml",
  "pcs",
  "isi",
  "pack",
  "i",
  "ii",
  "iii",
  "1",
  "2",
  "3",
]);

function tokenize(value: string): string[] {
  return normalizeName(value)
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .map((token) => SYNONYMS[token] ?? token)
    .filter((token) => token.length >= 3 && !STOPWORDS.has(token));
}

function nameScore(left: string, right: string): number {
  const leftTokens = tokenize(left);
  if (leftTokens.length === 0) return 0;
  const rightTokens = new Set(tokenize(right));
  let score = 0;
  for (const token of leftTokens) {
    if (rightTokens.has(token)) score += token.length;
  }
  return score;
}

export function roundPrice(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (value >= 1000) return Math.round(value / 100) * 100;
  if (value >= 100) return Math.round(value / 10) * 10;
  return Math.max(1, Math.round(value));
}

function hash01(input: string): number {
  let hash = 2166136261;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4294967296;
}

/**
 * Daily fallback when no market price API is configured.
 * Applies a small deterministic change (±2%) so prices stay fresh without
 * touching packaging costs. Manual syncs use a different seed.
 */
export function simulateDailyPrices(
  ingredients: Ingredient[],
  dateKey: string,
  manual = false,
): Map<string, number> {
  const salt = manual ? `${dateKey}|${Date.now()}` : dateKey;
  const updates = new Map<string, number>();

  for (const ingredient of ingredients) {
    if (ingredient.category === "Kemasan") continue;
    const factor = 1 + (hash01(`${ingredient.id}|${salt}`) - 0.5) * 0.04;
    const next = roundPrice(ingredient.purchasePrice * factor);
    if (next > 0) updates.set(ingredient.id, next);
  }

  return updates;
}

/**
 * Maps API entries to purchase prices. Entries may reference an ingredient by
 * id or name. When `unit` is provided, `price` is treated as price per that
 * unit (e.g. per kg) and converted to the ingredient's purchase package.
 */
export function mapMarketPrices(
  prices: MarketPriceEntry[],
  ingredients: Ingredient[],
): Map<string, number> {
  const byId = new Map(ingredients.map((ingredient) => [ingredient.id, ingredient]));
  const byName = new Map(
    ingredients.map((ingredient) => [normalizeName(ingredient.name), ingredient]),
  );
  const updates = new Map<string, number>();

  for (const entry of prices) {
    const price = Number(entry?.price);
    if (!Number.isFinite(price) || price <= 0) continue;

    let ingredient = entry.ingredientId ? byId.get(entry.ingredientId) : undefined;

    if (!ingredient && entry.name) {
      const key = normalizeName(entry.name);
      ingredient = byName.get(key);
      if (!ingredient) {
        ingredient = ingredients.find((candidate) => {
          const name = normalizeName(candidate.name);
          return name.length >= 4 && (key.includes(name) || name.includes(key));
        });
      }
      if (!ingredient) {
        let bestScore = 0;
        for (const candidate of ingredients) {
          const score = nameScore(entry.name, candidate.name);
          if (score > bestScore) {
            bestScore = score;
            ingredient = candidate;
          }
        }
        if (bestScore < 4) ingredient = undefined;
      }
    }

    if (!ingredient) continue;

    let purchasePrice = price;
    if (entry.unit && PURCHASE_UNITS.includes(entry.unit as Unit)) {
      const pricePerBase = price / unitFactorOf(entry.unit as Unit);
      purchasePrice =
        pricePerBase *
        ingredient.purchaseQty *
        unitFactorOf(ingredient.purchaseUnit);
    }

    const rounded = roundPrice(purchasePrice);
    if (rounded > 0) updates.set(ingredient.id, rounded);
  }

  return updates;
}

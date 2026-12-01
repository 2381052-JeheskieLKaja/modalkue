import test from "node:test";
import assert from "node:assert/strict";
import {
  baseQtyOf,
  computeRecipe,
  marginStatus,
  parseInputNumber,
  pricePerBaseOf,
  roundTo500,
  suggestPriceForTarget,
} from "./calc";
import type { Ingredient, Recipe } from "./types";

const sampleIngredients: Ingredient[] = [
  {
    id: "ing_tepung",
    name: "Tepung Terigu",
    category: "Bahan Utama",
    purchaseQty: 1,
    purchaseUnit: "kg",
    purchasePrice: 12000,
    updatedAt: "2026-11-30T00:00:00.000Z",
  },
  {
    id: "ing_telur",
    name: "Telur Ayam",
    category: "Bahan Utama",
    purchaseQty: 1000,
    purchaseUnit: "gram",
    purchasePrice: 28000,
    updatedAt: "2026-11-30T00:00:00.000Z",
  },
];

const sampleRecipe: Recipe = {
  id: "rec_test",
  name: "Kue Uji",
  yieldQty: 2,
  yieldUnit: "box",
  yieldNote: "",
  targetMargin: 35,
  sellingPrice: 20000,
  packagingPerUnit: 1500,
  energyCost: 2000,
  items: [
    { id: "i1", ingredientId: "ing_tepung", qty: 500 }, // 500g * 12 = 6000
    { id: "i2", ingredientId: "ing_telur", qty: 250 }, // 250g * 28 = 7000
  ],
  prevHpp: null,
  createdAt: "2026-11-30T00:00:00.000Z",
  updatedAt: "2026-11-30T00:00:00.000Z",
};

test("baseQtyOf and pricePerBaseOf convert kg to gram accurately", () => {
  assert.equal(baseQtyOf(sampleIngredients[0]), 1000);
  assert.equal(pricePerBaseOf(sampleIngredients[0]), 12);
});

test("computeRecipe calculates ingredient, packaging, HPP, profit, and margin accurately", () => {
  const cost = computeRecipe(sampleRecipe, sampleIngredients);
  // ingredientCost = 6000 + 7000 = 13000
  assert.equal(cost.ingredientCost, 13000);
  // totalModal = 13000 + 2000 = 15000
  assert.equal(cost.totalModal, 15000);
  // packagingTotal = 1500 * 2 = 3000
  assert.equal(cost.packagingTotal, 3000);
  // hppBatch = 18000 -> hppPerUnit = 9000
  assert.equal(cost.hppBatch, 18000);
  assert.equal(cost.hppPerUnit, 9000);
  // revenueBatch = 40000, profitBatch = 22000, profitPerUnit = 11000
  assert.equal(cost.revenueBatch, 40000);
  assert.equal(cost.profitBatch, 22000);
  assert.equal(cost.profitPerUnit, 11000);
  // margin = (20000 - 9000) / 20000 * 100 = 55%
  assert.equal(cost.margin, 55);
  assert.equal(cost.status, "AMAN");
  // suggestedPrice = ceil(9000 / 0.65 / 500)*500 = ceil(13846.15/500)*500 = 14000
  assert.equal(cost.suggestedPrice, 14000);
});

test("computeRecipe handles priceOverrides and negative/zero guards", () => {
  const cost = computeRecipe(
    { ...sampleRecipe, sellingPrice: 0 },
    sampleIngredients,
    { ing_tepung: 20 },
  );
  // 500*20 + 250*28 = 17000 + 2000 + 3000 = 22000 / 2 = 11000
  assert.equal(cost.hppPerUnit, 11000);
  assert.equal(cost.margin, 0);
  assert.equal(cost.status, "KRITIS");
});

test("marginStatus distinguishes AMAN, MENIPIS, and KRITIS", () => {
  assert.equal(marginStatus(40, 35, 10000, 16667), "AMAN");
  assert.equal(marginStatus(25, 35, 15000, 20000), "MENIPIS");
  assert.equal(marginStatus(10, 10, 18000, 20000), "MENIPIS");
  assert.equal(marginStatus(-10, 35, 22000, 20000), "KRITIS");
});

test("roundTo500, suggestPriceForTarget, and parseInputNumber work cleanly", () => {
  assert.equal(roundTo500(13846), 14000);
  assert.equal(roundTo500(0), 0);
  assert.equal(suggestPriceForTarget(10000, 50), 20000);
  assert.equal(parseInputNumber("12,5"), 12.5);
  assert.equal(parseInputNumber("invalid"), 0);
});

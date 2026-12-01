"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  computeRecipe,
  createId,
  pricePerBaseOf,
  recipesUsingIngredient,
} from "./calc";
import {
  localDateKey,
  mapMarketPrices,
  PRICE_AUTO_KEY,
  PRICE_SYNC_KEY,
  simulateDailyPrices,
  type MarketPriceEntry,
  type PriceSource,
  type PriceSyncState,
} from "./prices";
import { createSeedData, normalizeData, STORAGE_KEY } from "./seed";
import type { AppData, Ingredient, Recipe } from "./types";

export interface IngredientInput {
  name: string;
  category: Ingredient["category"];
  purchaseQty: number;
  purchaseUnit: Ingredient["purchaseUnit"];
  purchasePrice: number;
}

export interface ToastState {
  id: number;
  message: string;
  tone: "default" | "success" | "warning" | "danger";
}

interface AppContextValue {
  data: AppData;
  mounted: boolean;
  toast: ToastState | null;
  updateIngredient: (
    input: IngredientInput,
    id?: string,
  ) => { affected: number; priceChanged: boolean };
  deleteIngredient: (id: string) => { ok: boolean; reason?: string };
  saveRecipe: (recipe: Recipe) => void;
  deleteRecipe: (id: string) => void;
  applySuggestedPrice: (id: string) => number;
  applyPriceIncreases: (increases: Record<string, number>) => {
    affected: number;
    changedIngredients: number;
  };
  resetData: () => void;
  priceSync: PriceSyncState | null;
  priceSyncing: boolean;
  autoPriceSync: boolean;
  setAutoPriceSync: (value: boolean) => void;
  syncPrices: (options?: { manual?: boolean }) => Promise<{
    changed: number;
    source: PriceSource;
    error?: string;
  }>;
  notify: (message: string, tone?: ToastState["tone"]) => void;
  dismissToast: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

let toastCounter = 0;

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData>(() => createSeedData());
  const [mounted, setMounted] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [priceSync, setPriceSync] = useState<PriceSyncState | null>(null);
  const [priceSyncing, setPriceSyncing] = useState(false);
  const [autoPriceSync, setAutoPriceSyncState] = useState(true);
  const dataRef = useRef(data);
  const priceSyncRef = useRef(priceSync);
  const syncingRef = useRef(false);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  useEffect(() => {
    priceSyncRef.current = priceSync;
  }, [priceSync]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = normalizeData(JSON.parse(raw));
        // Hydrate once from the browser store after the first client render.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (parsed) setData(parsed);
      }
      const rawSync = window.localStorage.getItem(PRICE_SYNC_KEY);
      if (rawSync) {
        const parsedSync = JSON.parse(rawSync) as PriceSyncState;
        if (
          parsedSync &&
          typeof parsedSync.lastSyncDate === "string" &&
          (parsedSync.source === "api" || parsedSync.source === "simulasi")
        ) {
          setPriceSync(parsedSync);
        }
      }
      const rawAuto = window.localStorage.getItem(PRICE_AUTO_KEY);
      if (rawAuto !== null) {
        setAutoPriceSyncState(rawAuto !== "0");
      }
    } catch {
      // Ignore corrupt storage and continue with seed data.
    }
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Storage may be unavailable (private mode); the app still works in memory.
    }
  }, [data, mounted]);

  const notify = useCallback(
    (message: string, tone: ToastState["tone"] = "default") => {
      toastCounter += 1;
      setToast({ id: toastCounter, message, tone });
    },
    [],
  );

  const dismissToast = useCallback(() => setToast(null), []);

  const setAutoPriceSync = useCallback((value: boolean) => {
    setAutoPriceSyncState(value);
    try {
      window.localStorage.setItem(PRICE_AUTO_KEY, value ? "1" : "0");
    } catch {
      // Ignore storage failures.
    }
  }, []);

  const syncPrices = useCallback(
    async (options?: { manual?: boolean }) => {
      if (syncingRef.current) {
        return {
          changed: 0,
          source: "api" as PriceSource,
          error: "Sinkronisasi sedang berjalan.",
        };
      }

      syncingRef.current = true;
      setPriceSyncing(true);

      const snapshot = dataRef.current;
      const now = new Date();
      const today = localDateKey(now);
      let source: PriceSource = "simulasi";
      let updates = new Map<string, number>();
      let error: string | undefined;

      try {
        let configured = false;

        try {
          const response = await fetch("/api/market-prices", {
            cache: "no-store",
          });
          const payload = (await response.json().catch(() => null)) as
            | {
                configured?: boolean;
                prices?: MarketPriceEntry[];
                error?: string;
              }
            | null;

          configured = Boolean(payload?.configured);
          if (configured) {
            source = "api";
            if (payload?.error) {
              error = payload.error;
            } else {
              updates = mapMarketPrices(
                Array.isArray(payload?.prices) ? payload.prices : [],
                snapshot.ingredients,
              );
            }
          }
        } catch {
          error = "Tidak dapat menghubungi layanan harga pasar.";
        }

        if (!configured) {
          source = "simulasi";
          error = undefined;
          updates = simulateDailyPrices(
            snapshot.ingredients,
            today,
            options?.manual ?? false,
          );
        } else if (error) {
          source = "simulasi";
          updates = simulateDailyPrices(
            snapshot.ingredients,
            today,
            options?.manual ?? false,
          );
        }

        const changed = [...updates.entries()].filter(([id, price]) => {
          const ingredient = snapshot.ingredients.find(
            (item) => item.id === id,
          );
          return ingredient
            ? Math.round(ingredient.purchasePrice) !== Math.round(price)
            : false;
        });
        const changedIds = new Set(changed.map(([id]) => id));
        const affectedRecipes = snapshot.recipes.filter((recipe) =>
          recipe.items.some((item) => changedIds.has(item.ingredientId)),
        );
        const previousHpp = new Map(
          affectedRecipes.map((recipe) => [
            recipe.id,
            computeRecipe(recipe, snapshot.ingredients).hppPerUnit,
          ]),
        );

        if (changed.length > 0) {
          const timestamp = now.toISOString();
          setData((current) => ({
            ...current,
            ingredients: current.ingredients.map((ingredient) => {
              const next = updates.get(ingredient.id);
              return next && next > 0
                ? { ...ingredient, purchasePrice: next, updatedAt: timestamp }
                : ingredient;
            }),
            recipes: current.recipes.map((recipe) => {
              const oldHpp = previousHpp.get(recipe.id);
              if (oldHpp === undefined) return recipe;
              return { ...recipe, prevHpp: oldHpp, updatedAt: timestamp };
            }),
          }));
        }

        const nextState: PriceSyncState = {
          lastSyncDate: today,
          syncedAt: now.toISOString(),
          source,
          changed: changed.length,
          ...(error ? { error } : {}),
        };
        setPriceSync(nextState);
        try {
          window.localStorage.setItem(
            PRICE_SYNC_KEY,
            JSON.stringify(nextState),
          );
        } catch {
          // Ignore storage failures.
        }

        if (error) {
          notify(
            changed.length > 0
              ? `API harga gagal, memakai simulasi: ${error}`
              : `Gagal memperbarui harga pasar: ${error}`,
            changed.length > 0 ? "warning" : "danger",
          );
        } else if (changed.length > 0) {
          notify(
            source === "api"
              ? `Harga pasar diperbarui: ${changed.length} bahan disesuaikan.`
              : `Simulasi harga harian: ${changed.length} bahan disesuaikan.`,
            source === "api" ? "success" : "default",
          );
        } else if (options?.manual) {
          notify("Harga sudah paling baru. Tidak ada perubahan.", "default");
        }

        return {
          changed: changed.length,
          source,
          ...(error ? { error } : {}),
        };
      } finally {
        syncingRef.current = false;
        setPriceSyncing(false);
      }
    },
    [notify],
  );

  useEffect(() => {
    if (!mounted || !autoPriceSync) return;

    function maybeSync() {
      if (priceSyncRef.current?.lastSyncDate === localDateKey()) return;
      void syncPrices({ manual: false });
    }

    maybeSync();
    const interval = window.setInterval(maybeSync, 60_000);
    return () => window.clearInterval(interval);
  }, [mounted, autoPriceSync, syncPrices]);

  const updateIngredient = useCallback(
    (input: IngredientInput, id?: string) => {
      const now = new Date().toISOString();
      const existing = id
        ? data.ingredients.find((ingredient) => ingredient.id === id)
        : undefined;
      const next: Ingredient = {
        id: existing?.id ?? createId("ing"),
        ...input,
        updatedAt: now,
      };
      const priceChanged = existing
        ? pricePerBaseOf(existing) !== pricePerBaseOf(next)
        : false;
      const affectedRecipes =
        existing && priceChanged
          ? recipesUsingIngredient(data.recipes, existing.id)
          : [];
      const previousHpp = new Map(
        affectedRecipes.map((recipe) => [
          recipe.id,
          computeRecipe(recipe, data.ingredients).hppPerUnit,
        ]),
      );

      setData((current) => ({
        ...current,
        ingredients: existing
          ? current.ingredients.map((ingredient) =>
              ingredient.id === existing.id ? next : ingredient,
            )
          : [...current.ingredients, next],
        recipes: current.recipes.map((recipe) => {
          const oldHpp = previousHpp.get(recipe.id);
          if (oldHpp === undefined) return recipe;
          return { ...recipe, prevHpp: oldHpp, updatedAt: now };
        }),
      }));

      return {
        affected: affectedRecipes.length,
        priceChanged,
      };
    },
    [data],
  );

  const deleteIngredient = useCallback(
    (id: string) => {
      const usedBy = recipesUsingIngredient(data.recipes, id);
      if (usedBy.length > 0) {
        return {
          ok: false,
          reason: `Bahan masih dipakai di ${usedBy.length} resep. Hapus dari komposisi resep terlebih dahulu.`,
        };
      }
      setData((current) => ({
        ...current,
        ingredients: current.ingredients.filter(
          (ingredient) => ingredient.id !== id,
        ),
      }));
      return { ok: true };
    },
    [data],
  );

  const saveRecipe = useCallback((recipe: Recipe) => {
    const now = new Date().toISOString();
    setData((current) => {
      const exists = current.recipes.some((item) => item.id === recipe.id);
      const next: Recipe = {
        ...recipe,
        prevHpp: null,
        updatedAt: now,
      };
      return {
        ...current,
        recipes: exists
          ? current.recipes.map((item) =>
              item.id === recipe.id ? next : item,
            )
          : [...current.recipes, next],
      };
    });
  }, []);

  const deleteRecipe = useCallback((id: string) => {
    setData((current) => ({
      ...current,
      recipes: current.recipes.filter((recipe) => recipe.id !== id),
    }));
  }, []);

  const applySuggestedPrice = useCallback(
    (id: string) => {
      const recipe = data.recipes.find((item) => item.id === id);
      if (!recipe) return 0;
      const cost = computeRecipe(recipe, data.ingredients);
      const price = cost.suggestedPrice;
      setData((current) => ({
        ...current,
        recipes: current.recipes.map((item) =>
          item.id === id
            ? { ...item, sellingPrice: price, updatedAt: new Date().toISOString() }
            : item,
        ),
      }));
      return price;
    },
    [data],
  );

  const applyPriceIncreases = useCallback(
    (increases: Record<string, number>) => {
      const now = new Date().toISOString();
      const changed = Object.entries(increases).filter(
        ([, percent]) => Number.isFinite(percent) && percent > 0,
      );
      if (changed.length === 0) {
        return { affected: 0, changedIngredients: 0 };
      }
      const changedIds = new Set(changed.map(([id]) => id));
      const affected = data.recipes.filter((recipe) =>
        recipe.items.some((item) => changedIds.has(item.ingredientId)),
      );
      const previousHpp = new Map(
        affected.map((recipe) => [
          recipe.id,
          computeRecipe(recipe, data.ingredients).hppPerUnit,
        ]),
      );

      setData((current) => ({
        ...current,
        ingredients: current.ingredients.map((ingredient) => {
          const percent = increases[ingredient.id];
          if (!percent || percent <= 0) return ingredient;
          return {
            ...ingredient,
            purchasePrice: Math.round(
              ingredient.purchasePrice * (1 + percent / 100),
            ),
            updatedAt: now,
          };
        }),
        recipes: current.recipes.map((recipe) => {
          const oldHpp = previousHpp.get(recipe.id);
          if (oldHpp === undefined) return recipe;
          return { ...recipe, prevHpp: oldHpp, updatedAt: now };
        }),
      }));

      return {
        affected: affected.length,
        changedIngredients: changed.length,
      };
    },
    [data],
  );

  const resetData = useCallback(() => {
    const seed = createSeedData(new Date().toISOString());
    setData(seed);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
    } catch {
      // Ignore storage failures.
    }
    notify("Data contoh berhasil dimuat ulang.", "success");
  }, [notify]);

  const value = useMemo<AppContextValue>(
    () => ({
      data,
      mounted,
      toast,
      updateIngredient,
      deleteIngredient,
      saveRecipe,
      deleteRecipe,
      applySuggestedPrice,
      applyPriceIncreases,
      resetData,
      priceSync,
      priceSyncing,
      autoPriceSync,
      setAutoPriceSync,
      syncPrices,
      notify,
      dismissToast,
    }),
    [
      data,
      mounted,
      toast,
      updateIngredient,
      deleteIngredient,
      saveRecipe,
      deleteRecipe,
      applySuggestedPrice,
      applyPriceIncreases,
      resetData,
      priceSync,
      priceSyncing,
      autoPriceSync,
      setAutoPriceSync,
      syncPrices,
      notify,
      dismissToast,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useApp must be used within AppProvider");
  }
  return context;
}

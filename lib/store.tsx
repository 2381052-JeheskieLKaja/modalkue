"use client";

import {
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  type User,
} from "firebase/auth";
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
import { auth, googleProvider, testConnection } from "./firebase";
import {
  applyBulkPriceUpdatesToCloud,
  deleteIngredientFromCloud,
  deleteRecipeFromCloud,
  ensureUserDocumentAndMigrate,
  resetWorkspaceInCloud,
  saveIngredientToCloud,
  saveRecipeToCloud,
  subscribeUserWorkspace,
  updateAutoSyncPreferenceInCloud,
  updateRecipeSellingPriceInCloud,
} from "./firestore-sync";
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
import type {
  AppData,
  CalculationHistoryEntry,
  CalculationSnapshot,
  Ingredient,
  Recipe,
} from "./types";

const HISTORY_STORAGE_KEY = "modalkue:history:v1";

export type CloudStatus = "local" | "syncing" | "synced" | "error";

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
  user: User | null;
  authReady: boolean;
  authBusy: boolean;
  cloudStatus: CloudStatus;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  calculationHistory: CalculationHistoryEntry[];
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

function readLocalAppData(): AppData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = normalizeData(JSON.parse(raw));
      if (parsed) return parsed;
    }
  } catch {
    // Ignore storage errors.
  }
  return createSeedData();
}

function readLocalHistory(): CalculationHistoryEntry[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.slice(0, 20);
    }
  } catch {
    // Ignore storage errors.
  }
  return [];
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData>(() => createSeedData());
  const [mounted, setMounted] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<CloudStatus>("local");
  const [calculationHistory, setCalculationHistory] = useState<
    CalculationHistoryEntry[]
  >([]);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [priceSync, setPriceSync] = useState<PriceSyncState | null>(null);
  const [priceSyncing, setPriceSyncing] = useState(false);
  const [autoPriceSync, setAutoPriceSyncState] = useState(true);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const dataRef = useRef(data);
  const priceSyncRef = useRef(priceSync);
  const autoPriceSyncRef = useRef(autoPriceSync);
  const userRef = useRef(user);
  const syncingRef = useRef(false);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  useEffect(() => {
    priceSyncRef.current = priceSync;
  }, [priceSync]);

  useEffect(() => {
    autoPriceSyncRef.current = autoPriceSync;
  }, [autoPriceSync]);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const notify = useCallback(
    (message: string, tone: ToastState["tone"] = "default") => {
      toastCounter += 1;
      setToast({ id: toastCounter, message, tone });
    },
    [],
  );

  const dismissToast = useCallback(() => setToast(null), []);

  // Initial client hydration from localStorage + Firestore connection check
  useEffect(() => {
    void testConnection();

    const timer = window.setTimeout(() => {
      try {
        const localData = readLocalAppData();
        setData(localData);
        setCalculationHistory(readLocalHistory());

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
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  // Persist to localStorage when in local mode (and keep offline cache)
  useEffect(() => {
    if (!mounted || user) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Storage may be unavailable.
    }
  }, [data, mounted, user]);

  useEffect(() => {
    if (!mounted || user) return;
    try {
      window.localStorage.setItem(
        HISTORY_STORAGE_KEY,
        JSON.stringify(calculationHistory.slice(0, 20)),
      );
    } catch {
      // Storage may be unavailable.
    }
  }, [calculationHistory, mounted, user]);

  // Firebase Auth listener & real-time Firestore subscription
  useEffect(() => {
    if (!mounted) return;
    let unsubWorkspace: (() => void) | null = null;
    let cancelled = false;

    const unsubAuth = onAuthStateChanged(auth, async (nextUser) => {
      if (unsubWorkspace) {
        unsubWorkspace();
        unsubWorkspace = null;
      }

      if (!nextUser) {
        setUser(null);
        setCloudStatus("local");
        setData(readLocalAppData());
        setCalculationHistory(readLocalHistory());
        setAuthReady(true);
        return;
      }

      setUser(nextUser);
      setCloudStatus("syncing");
      setAuthReady(true);

      try {
        const init = await ensureUserDocumentAndMigrate(
          nextUser,
          dataRef.current,
          autoPriceSyncRef.current,
        );
        if (cancelled) return;

        if (typeof init.autoPriceSync === "boolean") {
          setAutoPriceSyncState(init.autoPriceSync);
        }
        if (init.priceSync !== undefined) {
          setPriceSync(init.priceSync);
        }
        if (init.migrated) {
          notify(
            "Akun terhubung! Data lokal berhasil disimpan ke database cloud.",
            "success",
          );
        }

        let gotIngredients = false;
        let gotRecipes = false;

        unsubWorkspace = subscribeUserWorkspace(nextUser.uid, {
          onIngredients: (items) => {
            gotIngredients = true;
            const sorted = [...items].sort((a, b) =>
              (a.createdAt ?? a.updatedAt).localeCompare(
                b.createdAt ?? b.updatedAt,
              ),
            );
            setData((current) => ({ ...current, ingredients: sorted }));
            if (gotIngredients && gotRecipes) setCloudStatus("synced");
          },
          onRecipes: (items) => {
            gotRecipes = true;
            const sorted = [...items].sort((a, b) =>
              a.createdAt.localeCompare(b.createdAt),
            );
            setData((current) => ({ ...current, recipes: sorted }));
            if (gotIngredients && gotRecipes) setCloudStatus("synced");
          },
          onHistory: (items) => {
            setCalculationHistory(items);
          },
          onError: (err) => {
            setCloudStatus("error");
            const errorObj =
              err instanceof Error ? err : new Error(String(err));
            if (errorObj.message.includes("Missing or insufficient permissions")) {
              setFatalError(errorObj);
            } else {
              notify(
                "Sinkronisasi cloud terganggu. Coba muat ulang halaman.",
                "danger",
              );
            }
          },
        });
      } catch (err) {
        if (cancelled) return;
        setCloudStatus("error");
        const errorObj = err instanceof Error ? err : new Error(String(err));
        if (errorObj.message.includes("Missing or insufficient permissions")) {
          setFatalError(errorObj);
        } else {
          notify(
            "Gagal memuat data dari database cloud. Periksa koneksi Anda.",
            "danger",
          );
        }
      }
    });

    return () => {
      cancelled = true;
      unsubAuth();
      if (unsubWorkspace) unsubWorkspace();
    };
  }, [mounted, notify]);

  const signInWithGoogle = useCallback(async () => {
    if (authBusy) return;
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const code =
        typeof error === "object" && error && "code" in error
          ? String((error as { code: unknown }).code)
          : "";
      if (code === "auth/popup-closed-by-user") {
        notify("Login dibatalkan.", "default");
      } else if (code === "auth/popup-blocked") {
        notify(
          "Popup login diblokir browser. Izinkan popup untuk melanjutkan masuk.",
          "warning",
        );
      } else {
        notify("Gagal masuk dengan Google. Silakan coba lagi.", "danger");
      }
    } finally {
      setAuthBusy(false);
    }
  }, [authBusy, notify]);

  const signOutUser = useCallback(async () => {
    if (authBusy) return;
    setAuthBusy(true);
    try {
      await signOut(auth);
      notify("Berhasil keluar. Mode penyimpanan lokal aktif.", "default");
    } catch {
      notify("Gagal keluar dari akun.", "danger");
    } finally {
      setAuthBusy(false);
    }
  }, [authBusy, notify]);

  const setAutoPriceSync = useCallback(
    (value: boolean) => {
      setAutoPriceSyncState(value);
      try {
        window.localStorage.setItem(PRICE_AUTO_KEY, value ? "1" : "0");
      } catch {
        // Ignore storage failures.
      }
      const activeUser = userRef.current;
      if (activeUser) {
        void updateAutoSyncPreferenceInCloud(activeUser.uid, value).catch(
          () => {
            notify("Gagal menyimpan preferensi sinkronisasi.", "danger");
          },
        );
      }
    },
    [notify],
  );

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

        if (!configured || error) {
          source = "simulasi";
          if (!configured) error = undefined;
          updates = simulateDailyPrices(
            snapshot.ingredients,
            today,
            options?.manual ?? false,
          );
        }

        const changedEntries = [...updates.entries()].filter(([id, price]) => {
          const ingredient = snapshot.ingredients.find(
            (item) => item.id === id,
          );
          return ingredient
            ? Math.round(ingredient.purchasePrice) !== Math.round(price)
            : false;
        });
        const changedMap = new Map(changedEntries);
        const changedIds = new Set(changedEntries.map(([id]) => id));
        const affectedRecipes = snapshot.recipes.filter((recipe) =>
          recipe.items.some((item) => changedIds.has(item.ingredientId)),
        );

        const nextIngredients = snapshot.ingredients.map((ingredient) => {
          const next = changedMap.get(ingredient.id);
          return next && next > 0
            ? { ...ingredient, purchasePrice: next }
            : ingredient;
        });

        const previousHpp = new Map<string, number>();
        const snapshots: CalculationSnapshot[] = [];

        for (const recipe of affectedRecipes) {
          const beforeCost = computeRecipe(recipe, snapshot.ingredients);
          const afterCost = computeRecipe(recipe, nextIngredients);
          previousHpp.set(recipe.id, beforeCost.hppPerUnit);
          snapshots.push({
            recipeId: recipe.id,
            recipeName: recipe.name.slice(0, 120),
            beforeHpp: Math.round(beforeCost.hppPerUnit),
            afterHpp: Math.round(afterCost.hppPerUnit),
            beforeMargin: Math.round(beforeCost.margin * 100) / 100,
            afterMargin: Math.round(afterCost.margin * 100) / 100,
          });
        }

        const timestamp = now.toISOString();
        const historySummary =
          source === "api"
            ? `Sinkronisasi API: ${changedEntries.length} bahan diperbarui`
            : `Simulasi harga harian: ${changedEntries.length} bahan disesuaikan`;

        if (changedEntries.length > 0) {
          setData((current) => ({
            ...current,
            ingredients: current.ingredients.map((ingredient) => {
              const next = changedMap.get(ingredient.id);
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

          if (!userRef.current) {
            setCalculationHistory((prev) =>
              [
                {
                  id: createId("hist"),
                  source,
                  summary: historySummary,
                  changedIngredients: changedEntries.length,
                  affectedRecipes: affectedRecipes.length,
                  snapshots,
                  createdAt: timestamp,
                },
                ...prev,
              ].slice(0, 20),
            );
          }
        }

        const nextState: PriceSyncState = {
          lastSyncDate: today,
          syncedAt: timestamp,
          source,
          changed: changedEntries.length,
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

        const activeUser = userRef.current;
        if (activeUser) {
          void applyBulkPriceUpdatesToCloud(
            activeUser.uid,
            changedMap,
            previousHpp,
            changedEntries.length > 0
              ? {
                  source: source === "api" ? "api" : "simulasi",
                  summary: historySummary,
                  snapshots,
                }
              : undefined,
            {
              lastSyncDate: today,
              lastSyncSource: source,
              lastSyncChanged: changedEntries.length,
              autoPriceSync: autoPriceSyncRef.current,
            },
          ).catch(() => {
            notify(
              "Harga diperbarui lokal, namun gagal tersimpan ke cloud.",
              "warning",
            );
          });
        }

        if (error) {
          notify(
            changedEntries.length > 0
              ? `API harga gagal, memakai simulasi: ${error}`
              : `Gagal memperbarui harga pasar: ${error}`,
            changedEntries.length > 0 ? "warning" : "danger",
          );
        } else if (changedEntries.length > 0) {
          notify(
            source === "api"
              ? `Harga pasar diperbarui: ${changedEntries.length} bahan disesuaikan.`
              : `Simulasi harga harian: ${changedEntries.length} bahan disesuaikan.`,
            source === "api" ? "success" : "default",
          );
        } else if (options?.manual) {
          notify("Harga sudah paling baru. Tidak ada perubahan.", "default");
        }

        return {
          changed: changedEntries.length,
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

  // Auto daily sync only after auth/cloud is ready
  useEffect(() => {
    if (!mounted || !authReady || !autoPriceSync) return;
    if (user && cloudStatus !== "synced") return;

    function maybeSync() {
      if (priceSyncRef.current?.lastSyncDate === localDateKey()) return;
      void syncPrices({ manual: false });
    }

    maybeSync();
    const interval = window.setInterval(maybeSync, 60_000);
    return () => window.clearInterval(interval);
  }, [mounted, authReady, user, cloudStatus, autoPriceSync, syncPrices]);

  const updateIngredient = useCallback(
    (input: IngredientInput, id?: string) => {
      const currentData = dataRef.current;
      const now = new Date().toISOString();
      const existing = id
        ? currentData.ingredients.find((ingredient) => ingredient.id === id)
        : undefined;
      const next: Ingredient = {
        id: existing?.id ?? createId("ing"),
        ...input,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      const priceChanged = existing
        ? pricePerBaseOf(existing) !== pricePerBaseOf(next)
        : false;
      const affectedRecipes =
        existing && priceChanged
          ? recipesUsingIngredient(currentData.recipes, existing.id)
          : [];

      const nextIngredients = existing
        ? currentData.ingredients.map((ingredient) =>
            ingredient.id === existing.id ? next : ingredient,
          )
        : [...currentData.ingredients, next];

      const previousHpp = new Map<string, number>();
      const snapshots: CalculationSnapshot[] = [];

      for (const recipe of affectedRecipes) {
        const beforeCost = computeRecipe(recipe, currentData.ingredients);
        const afterCost = computeRecipe(recipe, nextIngredients);
        previousHpp.set(recipe.id, beforeCost.hppPerUnit);
        snapshots.push({
          recipeId: recipe.id,
          recipeName: recipe.name.slice(0, 120),
          beforeHpp: Math.round(beforeCost.hppPerUnit),
          afterHpp: Math.round(afterCost.hppPerUnit),
          beforeMargin: Math.round(beforeCost.margin * 100) / 100,
          afterMargin: Math.round(afterCost.margin * 100) / 100,
        });
      }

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

      const summary = `Harga ${next.name} diperbarui (${affectedRecipes.length} resep terdampak)`;
      if (priceChanged && affectedRecipes.length > 0 && !userRef.current) {
        setCalculationHistory((prev) =>
          [
            {
              id: createId("hist"),
              source: "manual" as const,
              summary,
              changedIngredients: 1,
              affectedRecipes: affectedRecipes.length,
              snapshots,
              createdAt: now,
            },
            ...prev,
          ].slice(0, 20),
        );
      }

      const activeUser = userRef.current;
      if (activeUser) {
        void saveIngredientToCloud(
          activeUser.uid,
          next,
          !existing,
          previousHpp,
          priceChanged && affectedRecipes.length > 0
            ? { summary, snapshots }
            : undefined,
        ).catch(() => {
          notify("Gagal menyimpan perubahan bahan ke database cloud.", "danger");
        });
      }

      return {
        affected: affectedRecipes.length,
        priceChanged,
      };
    },
    [notify],
  );

  const deleteIngredient = useCallback(
    (id: string) => {
      const currentData = dataRef.current;
      const usedBy = recipesUsingIngredient(currentData.recipes, id);
      if (usedBy.length > 0) {
        const names = usedBy
          .slice(0, 3)
          .map((r) => r.name)
          .join(", ");
        const extra = usedBy.length > 3 ? ` (+${usedBy.length - 3} lainnya)` : "";
        return {
          ok: false,
          reason: `Bahan masih dipakai di ${usedBy.length} resep (${names}${extra}). Hapus dari komposisi resep terlebih dahulu.`,
        };
      }
      setData((current) => ({
        ...current,
        ingredients: current.ingredients.filter(
          (ingredient) => ingredient.id !== id,
        ),
      }));

      const activeUser = userRef.current;
      if (activeUser) {
        void deleteIngredientFromCloud(activeUser.uid, id).catch(() => {
          notify("Gagal menghapus bahan dari database cloud.", "danger");
        });
      }

      return { ok: true };
    },
    [notify],
  );

  const saveRecipe = useCallback(
    (recipe: Recipe) => {
      const now = new Date().toISOString();
      const exists = dataRef.current.recipes.some(
        (item) => item.id === recipe.id,
      );
      const next: Recipe = {
        ...recipe,
        prevHpp: null,
        updatedAt: now,
      };

      setData((current) => ({
        ...current,
        recipes: exists
          ? current.recipes.map((item) =>
              item.id === recipe.id ? next : item,
            )
          : [...current.recipes, next],
      }));

      const activeUser = userRef.current;
      if (activeUser) {
        void saveRecipeToCloud(activeUser.uid, next, !exists).catch(() => {
          notify("Gagal menyimpan resep ke database cloud.", "danger");
        });
      }
    },
    [notify],
  );

  const deleteRecipe = useCallback(
    (id: string) => {
      setData((current) => ({
        ...current,
        recipes: current.recipes.filter((recipe) => recipe.id !== id),
      }));

      const activeUser = userRef.current;
      if (activeUser) {
        void deleteRecipeFromCloud(activeUser.uid, id).catch(() => {
          notify("Gagal menghapus resep dari database cloud.", "danger");
        });
      }
    },
    [notify],
  );

  const applySuggestedPrice = useCallback(
    (id: string) => {
      const currentData = dataRef.current;
      const recipe = currentData.recipes.find((item) => item.id === id);
      if (!recipe) return 0;
      const cost = computeRecipe(recipe, currentData.ingredients);
      const price = cost.suggestedPrice;
      const now = new Date().toISOString();

      setData((current) => ({
        ...current,
        recipes: current.recipes.map((item) =>
          item.id === id
            ? { ...item, sellingPrice: price, updatedAt: now }
            : item,
        ),
      }));

      const activeUser = userRef.current;
      if (activeUser) {
        void updateRecipeSellingPriceInCloud(activeUser.uid, id, price).catch(
          () => {
            notify("Gagal menyimpan harga jual baru ke database cloud.", "danger");
          },
        );
      }

      return price;
    },
    [notify],
  );

  const applyPriceIncreases = useCallback(
    (increases: Record<string, number>) => {
      const currentData = dataRef.current;
      const now = new Date().toISOString();
      const changed = Object.entries(increases).filter(
        ([, percent]) => Number.isFinite(percent) && percent > 0,
      );
      if (changed.length === 0) {
        return { affected: 0, changedIngredients: 0 };
      }

      const changedIds = new Set(changed.map(([id]) => id));
      const affected = currentData.recipes.filter((recipe) =>
        recipe.items.some((item) => changedIds.has(item.ingredientId)),
      );

      const ingredientPricesMap = new Map<string, number>();
      const nextIngredients = currentData.ingredients.map((ingredient) => {
        const percent = increases[ingredient.id];
        if (!percent || percent <= 0) return ingredient;
        const nextPrice = Math.round(
          ingredient.purchasePrice * (1 + percent / 100),
        );
        ingredientPricesMap.set(ingredient.id, nextPrice);
        return {
          ...ingredient,
          purchasePrice: nextPrice,
          updatedAt: now,
        };
      });

      const previousHpp = new Map<string, number>();
      const snapshots: CalculationSnapshot[] = [];

      for (const recipe of affected) {
        const beforeCost = computeRecipe(recipe, currentData.ingredients);
        const afterCost = computeRecipe(recipe, nextIngredients);
        previousHpp.set(recipe.id, beforeCost.hppPerUnit);
        snapshots.push({
          recipeId: recipe.id,
          recipeName: recipe.name.slice(0, 120),
          beforeHpp: Math.round(beforeCost.hppPerUnit),
          afterHpp: Math.round(afterCost.hppPerUnit),
          beforeMargin: Math.round(beforeCost.margin * 100) / 100,
          afterMargin: Math.round(afterCost.margin * 100) / 100,
        });
      }

      setData((current) => ({
        ...current,
        ingredients: current.ingredients.map((ingredient) => {
          const nextPrice = ingredientPricesMap.get(ingredient.id);
          if (nextPrice === undefined) return ingredient;
          return {
            ...ingredient,
            purchasePrice: nextPrice,
            updatedAt: now,
          };
        }),
        recipes: current.recipes.map((recipe) => {
          const oldHpp = previousHpp.get(recipe.id);
          if (oldHpp === undefined) return recipe;
          return { ...recipe, prevHpp: oldHpp, updatedAt: now };
        }),
      }));

      const summary = `Simulasi diterapkan: ${changed.length} bahan naik harga, ${affected.length} resep terdampak`;
      if (!userRef.current) {
        setCalculationHistory((prev) =>
          [
            {
              id: createId("hist"),
              source: "simulasi" as const,
              summary,
              changedIngredients: changed.length,
              affectedRecipes: affected.length,
              snapshots,
              createdAt: now,
            },
            ...prev,
          ].slice(0, 20),
        );
      }

      const activeUser = userRef.current;
      if (activeUser) {
        void applyBulkPriceUpdatesToCloud(
          activeUser.uid,
          ingredientPricesMap,
          previousHpp,
          {
            source: "simulasi",
            summary,
            snapshots,
          },
        ).catch(() => {
          notify(
            "Simulasi diterapkan lokal, namun gagal tersimpan ke cloud.",
            "danger",
          );
        });
      }

      return {
        affected: affected.length,
        changedIngredients: changed.length,
      };
    },
    [notify],
  );

  const resetData = useCallback(() => {
    const seed = createSeedData(new Date().toISOString());
    setData(seed);
    setCalculationHistory([]);

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      window.localStorage.removeItem(HISTORY_STORAGE_KEY);
    } catch {
      // Ignore storage failures.
    }

    const activeUser = userRef.current;
    if (activeUser) {
      void resetWorkspaceInCloud(activeUser.uid, seed)
        .then(() => {
          notify("Data contoh berhasil dimuat ulang ke database.", "success");
        })
        .catch(() => {
          notify("Gagal mereset data di database cloud.", "danger");
        });
    } else {
      notify("Data contoh berhasil dimuat ulang.", "success");
    }
  }, [notify]);

  const value = useMemo<AppContextValue>(
    () => ({
      data,
      mounted,
      user,
      authReady,
      authBusy,
      cloudStatus,
      signInWithGoogle,
      signOutUser,
      calculationHistory,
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
      user,
      authReady,
      authBusy,
      cloudStatus,
      signInWithGoogle,
      signOutUser,
      calculationHistory,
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

  if (fatalError) {
    throw fatalError;
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useApp must be used within AppProvider");
  }
  return context;
}

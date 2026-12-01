import type { User } from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from "firebase/firestore";
import { createId } from "./calc";
import { db, handleFirestoreError, OperationType } from "./firebase";
import type { PriceSyncState } from "./prices";
import type {
  AppData,
  CalculationHistoryEntry,
  CalculationSnapshot,
  Ingredient,
  Recipe,
} from "./types";
import { isValidEntityId, SCHEMA_LIMITS } from "./validation";

function toIso(value: unknown, fallback = new Date().toISOString()): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === "string" && value.trim()) {
    return value;
  }
  return fallback;
}

function buildIngredientPayload(uid: string, ing: Ingredient) {
  return {
    ownerId: uid,
    name: ing.name.trim().slice(0, SCHEMA_LIMITS.INGREDIENT_NAME_MAX),
    category: ing.category,
    purchaseQty: Math.max(0.0001, ing.purchaseQty),
    purchaseUnit: ing.purchaseUnit,
    purchasePrice: Math.max(0, ing.purchasePrice),
  };
}

function buildRecipePayload(uid: string, rec: Recipe) {
  return {
    ownerId: uid,
    name: rec.name.trim().slice(0, SCHEMA_LIMITS.RECIPE_NAME_MAX),
    yieldQty: Math.max(0.0001, rec.yieldQty),
    yieldUnit:
      rec.yieldUnit.trim().slice(0, SCHEMA_LIMITS.YIELD_UNIT_MAX) || "unit",
    yieldNote: rec.yieldNote.trim().slice(0, SCHEMA_LIMITS.YIELD_NOTE_MAX),
    targetMargin: Math.min(
      SCHEMA_LIMITS.TARGET_MARGIN_MAX,
      Math.max(SCHEMA_LIMITS.TARGET_MARGIN_MIN, rec.targetMargin),
    ),
    sellingPrice: Math.max(0, rec.sellingPrice),
    packagingPerUnit: Math.max(0, rec.packagingPerUnit),
    energyCost: Math.max(0, rec.energyCost),
    items: rec.items.slice(0, SCHEMA_LIMITS.RECIPE_ITEMS_MAX).map((item) => ({
      id: isValidEntityId(item.id) ? item.id : createId("item"),
      ingredientId: item.ingredientId,
      qty: Math.max(0.0001, item.qty),
    })),
    prevHpp:
      rec.prevHpp !== null && Number.isFinite(rec.prevHpp)
        ? Math.max(0, rec.prevHpp)
        : null,
  };
}

export async function ensureUserDocumentAndMigrate(
  user: User,
  localData: AppData,
  autoPriceSync: boolean,
): Promise<{ migrated: boolean; autoPriceSync?: boolean; priceSync?: PriceSyncState | null }> {
  const uid = user.uid;
  const userPath = `users/${uid}`;
  const userRef = doc(db, "users", uid);

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (snap.exists()) {
    const profile = snap.data();
    const syncState: PriceSyncState | null =
      typeof profile.lastSyncDate === "string" &&
      (profile.lastSyncSource === "api" || profile.lastSyncSource === "simulasi")
        ? {
            lastSyncDate: profile.lastSyncDate,
            syncedAt: toIso(profile.syncedAt),
            source: profile.lastSyncSource,
            changed:
              typeof profile.lastSyncChanged === "number"
                ? profile.lastSyncChanged
                : 0,
          }
        : null;

    return {
      migrated: false,
      autoPriceSync:
        typeof profile.autoPriceSync === "boolean"
          ? profile.autoPriceSync
          : autoPriceSync,
      priceSync: syncState,
    };
  }

  // First time signing in: create user profile + migrate local/seed data atomically
  const batch = writeBatch(db);
  batch.set(userRef, {
    uid,
    displayName: (user.displayName || "Pemilik Usaha").slice(0, 100),
    email: (user.email || "user@modalkue.local").slice(0, 200),
    autoPriceSync,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  for (const ing of localData.ingredients) {
    const ingId = isValidEntityId(ing.id) ? ing.id : createId("ing");
    const ingRef = doc(db, "users", uid, "ingredients", ingId);
    batch.set(ingRef, {
      ...buildIngredientPayload(uid, ing),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  for (const rec of localData.recipes) {
    if (rec.items.length === 0) continue;
    const recId = isValidEntityId(rec.id) ? rec.id : createId("rec");
    const recRef = doc(db, "users", uid, "recipes", recId);
    batch.set(recRef, {
      ...buildRecipePayload(uid, rec),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  return { migrated: true, autoPriceSync, priceSync: null };
}

export function subscribeUserWorkspace(
  uid: string,
  callbacks: {
    onIngredients: (items: Ingredient[]) => void;
    onRecipes: (items: Recipe[]) => void;
    onHistory: (items: CalculationHistoryEntry[]) => void;
    onError: (error: unknown) => void;
  },
): Unsubscribe {
  const ingPath = `users/${uid}/ingredients`;
  const recPath = `users/${uid}/recipes`;
  const histPath = `users/${uid}/calculationHistory`;

  const unsubIng = onSnapshot(
    query(collection(db, "users", uid, "ingredients"), where("ownerId", "==", uid)),
    (snapshot) => {
      const items: Ingredient[] = snapshot.docs.map((d) => {
        const raw = d.data();
        return {
          id: d.id,
          name: String(raw.name ?? ""),
          category: raw.category as Ingredient["category"],
          purchaseQty: Number(raw.purchaseQty ?? 1),
          purchaseUnit: raw.purchaseUnit as Ingredient["purchaseUnit"],
          purchasePrice: Number(raw.purchasePrice ?? 0),
          createdAt: toIso(raw.createdAt),
          updatedAt: toIso(raw.updatedAt),
        };
      });
      callbacks.onIngredients(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, ingPath);
      } catch (wrapped) {
        callbacks.onError(wrapped);
      }
    },
  );

  const unsubRec = onSnapshot(
    query(collection(db, "users", uid, "recipes"), where("ownerId", "==", uid)),
    (snapshot) => {
      const items: Recipe[] = snapshot.docs.map((d) => {
        const raw = d.data();
        return {
          id: d.id,
          name: String(raw.name ?? ""),
          yieldQty: Number(raw.yieldQty ?? 1),
          yieldUnit: String(raw.yieldUnit ?? "unit"),
          yieldNote: String(raw.yieldNote ?? ""),
          targetMargin: Number(raw.targetMargin ?? 35),
          sellingPrice: Number(raw.sellingPrice ?? 0),
          packagingPerUnit: Number(raw.packagingPerUnit ?? 0),
          energyCost: Number(raw.energyCost ?? 0),
          items: Array.isArray(raw.items) ? raw.items : [],
          prevHpp: typeof raw.prevHpp === "number" ? raw.prevHpp : null,
          createdAt: toIso(raw.createdAt),
          updatedAt: toIso(raw.updatedAt),
        };
      });
      callbacks.onRecipes(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, recPath);
      } catch (wrapped) {
        callbacks.onError(wrapped);
      }
    },
  );

  const unsubHist = onSnapshot(
    query(
      collection(db, "users", uid, "calculationHistory"),
      where("ownerId", "==", uid),
    ),
    (snapshot) => {
      const items: CalculationHistoryEntry[] = snapshot.docs
        .map((d) => {
          const raw = d.data();
          return {
            id: d.id,
            source: (raw.source as CalculationHistoryEntry["source"]) ?? "manual",
            summary: String(raw.summary ?? ""),
            changedIngredients: Number(raw.changedIngredients ?? 0),
            affectedRecipes: Number(raw.affectedRecipes ?? 0),
            snapshots: Array.isArray(raw.snapshots) ? raw.snapshots : [],
            createdAt: toIso(raw.createdAt),
          };
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 20);
      callbacks.onHistory(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, histPath);
      } catch (wrapped) {
        callbacks.onError(wrapped);
      }
    },
  );

  return () => {
    unsubIng();
    unsubRec();
    unsubHist();
  };
}

export async function saveIngredientToCloud(
  uid: string,
  ingredient: Ingredient,
  isNew: boolean,
  affectedPrevHpp: Map<string, number>,
  historyEntry?: {
    summary: string;
    snapshots: CalculationSnapshot[];
  },
): Promise<void> {
  const ingPath = `users/${uid}/ingredients/${ingredient.id}`;
  const batch = writeBatch(db);
  const ingRef = doc(db, "users", uid, "ingredients", ingredient.id);

  if (isNew) {
    batch.set(ingRef, {
      ...buildIngredientPayload(uid, ingredient),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.update(ingRef, {
      name: ingredient.name.trim().slice(0, SCHEMA_LIMITS.INGREDIENT_NAME_MAX),
      category: ingredient.category,
      purchaseQty: Math.max(0.0001, ingredient.purchaseQty),
      purchaseUnit: ingredient.purchaseUnit,
      purchasePrice: Math.max(0, ingredient.purchasePrice),
      updatedAt: serverTimestamp(),
    });
  }

  for (const [recipeId, prevHpp] of affectedPrevHpp.entries()) {
    const recRef = doc(db, "users", uid, "recipes", recipeId);
    batch.update(recRef, {
      prevHpp: Math.max(0, prevHpp),
      updatedAt: serverTimestamp(),
    });
  }

  if (historyEntry && affectedPrevHpp.size > 0) {
    const histId = createId("hist");
    const histRef = doc(db, "users", uid, "calculationHistory", histId);
    batch.set(histRef, {
      ownerId: uid,
      source: "manual",
      summary: historyEntry.summary.slice(0, SCHEMA_LIMITS.HISTORY_SUMMARY_MAX),
      changedIngredients: 1,
      affectedRecipes: affectedPrevHpp.size,
      snapshots: historyEntry.snapshots.slice(
        0,
        SCHEMA_LIMITS.HISTORY_SNAPSHOTS_MAX,
      ),
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      ingPath,
    );
  }
}

export async function deleteIngredientFromCloud(
  uid: string,
  ingredientId: string,
): Promise<void> {
  const path = `users/${uid}/ingredients/${ingredientId}`;
  try {
    await deleteDoc(doc(db, "users", uid, "ingredients", ingredientId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveRecipeToCloud(
  uid: string,
  recipe: Recipe,
  isNew: boolean,
): Promise<void> {
  const path = `users/${uid}/recipes/${recipe.id}`;
  const recRef = doc(db, "users", uid, "recipes", recipe.id);
  const payload = buildRecipePayload(uid, recipe);

  try {
    if (isNew) {
      await setDoc(recRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(recRef, {
        name: payload.name,
        yieldQty: payload.yieldQty,
        yieldUnit: payload.yieldUnit,
        yieldNote: payload.yieldNote,
        targetMargin: payload.targetMargin,
        sellingPrice: payload.sellingPrice,
        packagingPerUnit: payload.packagingPerUnit,
        energyCost: payload.energyCost,
        items: payload.items,
        prevHpp: null,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      path,
    );
  }
}

export async function deleteRecipeFromCloud(
  uid: string,
  recipeId: string,
): Promise<void> {
  const path = `users/${uid}/recipes/${recipeId}`;
  try {
    await deleteDoc(doc(db, "users", uid, "recipes", recipeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateRecipeSellingPriceInCloud(
  uid: string,
  recipeId: string,
  sellingPrice: number,
): Promise<void> {
  const path = `users/${uid}/recipes/${recipeId}`;
  try {
    await updateDoc(doc(db, "users", uid, "recipes", recipeId), {
      sellingPrice: Math.max(0, sellingPrice),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function applyBulkPriceUpdatesToCloud(
  uid: string,
  ingredientPrices: Map<string, number>,
  affectedPrevHpp: Map<string, number>,
  historyEntry?: {
    source: "simulasi" | "api";
    summary: string;
    snapshots: CalculationSnapshot[];
  },
  syncMeta?: {
    lastSyncDate: string;
    lastSyncSource: "api" | "simulasi";
    lastSyncChanged: number;
    autoPriceSync: boolean;
  },
): Promise<void> {
  const batch = writeBatch(db);
  const rootPath = `users/${uid}`;

  for (const [ingId, price] of ingredientPrices.entries()) {
    const ingRef = doc(db, "users", uid, "ingredients", ingId);
    batch.update(ingRef, {
      purchasePrice: Math.max(0, price),
      updatedAt: serverTimestamp(),
    });
  }

  for (const [recId, prevHpp] of affectedPrevHpp.entries()) {
    const recRef = doc(db, "users", uid, "recipes", recId);
    batch.update(recRef, {
      prevHpp: Math.max(0, prevHpp),
      updatedAt: serverTimestamp(),
    });
  }

  if (historyEntry && ingredientPrices.size > 0) {
    const histId = createId("hist");
    const histRef = doc(db, "users", uid, "calculationHistory", histId);
    batch.set(histRef, {
      ownerId: uid,
      source: historyEntry.source,
      summary: historyEntry.summary.slice(0, SCHEMA_LIMITS.HISTORY_SUMMARY_MAX),
      changedIngredients: ingredientPrices.size,
      affectedRecipes: affectedPrevHpp.size,
      snapshots: historyEntry.snapshots.slice(
        0,
        SCHEMA_LIMITS.HISTORY_SNAPSHOTS_MAX,
      ),
      createdAt: serverTimestamp(),
    });
  }

  if (syncMeta) {
    const userRef = doc(db, "users", uid);
    batch.update(userRef, {
      autoPriceSync: syncMeta.autoPriceSync,
      lastSyncDate: syncMeta.lastSyncDate,
      lastSyncSource: syncMeta.lastSyncSource,
      lastSyncChanged: syncMeta.lastSyncChanged,
      syncedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, rootPath);
  }
}

export async function updateAutoSyncPreferenceInCloud(
  uid: string,
  autoPriceSync: boolean,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, "users", uid), {
      autoPriceSync,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function resetWorkspaceInCloud(
  uid: string,
  seedData: AppData,
): Promise<void> {
  const rootPath = `users/${uid}`;
  try {
    const [ingSnap, recSnap, histSnap] = await Promise.all([
      getDocs(
        query(collection(db, "users", uid, "ingredients"), where("ownerId", "==", uid)),
      ),
      getDocs(
        query(collection(db, "users", uid, "recipes"), where("ownerId", "==", uid)),
      ),
      getDocs(
        query(
          collection(db, "users", uid, "calculationHistory"),
          where("ownerId", "==", uid),
        ),
      ),
    ]);

    const batch = writeBatch(db);
    ingSnap.docs.forEach((d) => batch.delete(d.ref));
    recSnap.docs.forEach((d) => batch.delete(d.ref));
    histSnap.docs.forEach((d) => batch.delete(d.ref));

    for (const ing of seedData.ingredients) {
      batch.set(doc(db, "users", uid, "ingredients", ing.id), {
        ...buildIngredientPayload(uid, ing),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const rec of seedData.recipes) {
      batch.set(doc(db, "users", uid, "recipes", rec.id), {
        ...buildRecipePayload(uid, rec),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, rootPath);
  }
}

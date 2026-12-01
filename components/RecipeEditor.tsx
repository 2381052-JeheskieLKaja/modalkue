"use client";

import { useMemo, useRef, useState } from "react";
import {
  baseUnitOf,
  computeRecipe,
  createId,
  pricePerBaseOf,
} from "@/lib/calc";
import { formatPercent, formatRupiah } from "@/lib/format";
import { useApp } from "@/lib/store";
import type { Recipe } from "@/lib/types";
import { Button, Field, Modal, StatusBadge, cn } from "./ui";

interface DraftItem {
  id: string;
  ingredientId: string;
  qty: string;
}

interface Draft {
  name: string;
  yieldQty: string;
  yieldUnit: string;
  yieldNote: string;
  targetMargin: string;
  sellingPrice: string;
  packagingPerUnit: string;
  energyCost: string;
  items: DraftItem[];
}

const newDraft: Draft = {
  name: "",
  yieldQty: "1",
  yieldUnit: "loyang",
  yieldNote: "",
  targetMargin: "35",
  sellingPrice: "",
  packagingPerUnit: "0",
  energyCost: "0",
  items: [],
};

function draftFrom(recipe: Recipe | null): Draft {
  if (!recipe) return { ...newDraft, items: [] };
  return {
    name: recipe.name,
    yieldQty: String(recipe.yieldQty),
    yieldUnit: recipe.yieldUnit,
    yieldNote: recipe.yieldNote,
    targetMargin: String(recipe.targetMargin),
    sellingPrice: String(recipe.sellingPrice),
    packagingPerUnit: String(recipe.packagingPerUnit),
    energyCost: String(recipe.energyCost),
    items: recipe.items.map((item) => ({
      id: item.id,
      ingredientId: item.ingredientId,
      qty: String(item.qty),
    })),
  };
}

function parseNumber(value: string): number {
  const parsed = Number(value.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : 0;
}

export function RecipeEditor({
  recipe,
  onClose,
}: {
  recipe: Recipe | null;
  onClose: () => void;
}) {
  const { data, saveRecipe, notify } = useApp();
  const [draft, setDraft] = useState<Draft>(() => draftFrom(recipe));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const prevHppRef = useRef<number | null>(null);
  const [hppFlash, setHppFlash] = useState(false);

  const parsedRecipe = useMemo<Recipe>(() => {
    const now = new Date().toISOString();
    return {
      id: recipe?.id ?? "draft",
      name: draft.name,
      yieldQty: parseNumber(draft.yieldQty),
      yieldUnit: draft.yieldUnit,
      yieldNote: draft.yieldNote,
      targetMargin: parseNumber(draft.targetMargin),
      sellingPrice: parseNumber(draft.sellingPrice),
      packagingPerUnit: parseNumber(draft.packagingPerUnit),
      energyCost: parseNumber(draft.energyCost),
      items: draft.items.map((item) => ({
        id: item.id,
        ingredientId: item.ingredientId,
        qty: parseNumber(item.qty),
      })),
      prevHpp: recipe?.prevHpp ?? null,
      createdAt: recipe?.createdAt ?? now,
      updatedAt: now,
    };
  }, [draft, recipe]);

  const cost = useMemo(() => {
    const c = computeRecipe(parsedRecipe, data.ingredients);
    // Trigger HPP flash when value changes significantly
    if (prevHppRef.current !== null && Math.abs(c.hppPerUnit - prevHppRef.current) > 1) {
      setHppFlash(true);
      setTimeout(() => setHppFlash(false), 1200);
    }
    prevHppRef.current = c.hppPerUnit;
    return c;
  }, [parsedRecipe, data.ingredients]);

  const ingredientMap = useMemo(
    () => new Map(data.ingredients.map((ingredient) => [ingredient.id, ingredient])),
    [data.ingredients],
  );

  function updateDraft(patch: Partial<Draft>) {
    setDraft((current) => ({ ...current, ...patch }));
  }

  function updateItem(id: string, patch: Partial<DraftItem>) {
    setDraft((current) => ({
      ...current,
      items: current.items.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    }));
  }

  function removeItem(id: string) {
    setDraft((current) => ({
      ...current,
      items: current.items.filter((item) => item.id !== id),
    }));
  }

  function addItem() {
    const used = new Set(draft.items.map((item) => item.ingredientId));
    const next = data.ingredients.find((ingredient) => !used.has(ingredient.id));
    if (!next) {
      notify("Semua bahan sudah masuk ke komposisi.", "warning");
      return;
    }
    setDraft((current) => ({
      ...current,
      items: [
        ...current.items,
        { id: createId("item"), ingredientId: next.id, qty: "" },
      ],
    }));
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    const yieldQty = parseNumber(draft.yieldQty);
    const targetMargin = parseNumber(draft.targetMargin);
    const sellingPrice = parseNumber(draft.sellingPrice);

    if (!draft.name.trim()) nextErrors.name = "Nama produk wajib diisi.";
    if (yieldQty <= 0) nextErrors.yieldQty = "Hasil jadi harus lebih dari 0.";
    if (!draft.yieldUnit.trim()) nextErrors.yieldUnit = "Satuan jual wajib diisi.";
    if (targetMargin <= 0 || targetMargin >= 100) {
      nextErrors.targetMargin = "Target margin harus antara 1–99%.";
    }
    if (sellingPrice < 0) nextErrors.sellingPrice = "Harga jual tidak boleh negatif.";

    const validItems = draft.items.filter(
      (item) => item.ingredientId && parseNumber(item.qty) > 0,
    );
    if (validItems.length === 0) {
      nextErrors.items = "Isi minimal satu bahan dengan takaran di atas 0.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const now = new Date().toISOString();
    const next: Recipe = {
      id: recipe?.id ?? createId("rec"),
      name: draft.name.trim(),
      yieldQty,
      yieldUnit: draft.yieldUnit.trim(),
      yieldNote: draft.yieldNote.trim(),
      targetMargin,
      sellingPrice,
      packagingPerUnit: Math.max(0, parseNumber(draft.packagingPerUnit)),
      energyCost: Math.max(0, parseNumber(draft.energyCost)),
      items: validItems.map((item) => ({
        id: item.id,
        ingredientId: item.ingredientId,
        qty: parseNumber(item.qty),
      })),
      prevHpp: recipe?.prevHpp ?? null,
      createdAt: recipe?.createdAt ?? now,
      updatedAt: now,
    };

    saveRecipe(next);
    notify(`Resep ${next.name} disimpan.`, "success");
    onClose();
  }

  return (
    <Modal
      open
      onClose={onClose}
      wide
      title={recipe ? "Ubah resep" : "Tambah resep"}
      description="Susun komposisi per satu kali adonan. HPP dan saran harga dihitung langsung saat Anda mengetik."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Batal</Button>
          <Button variant="primary" type="submit" form="recipe-form">Simpan resep</Button>
        </>
      }
    >
      <form id="recipe-form" onSubmit={handleSubmit} className="space-y-5">
        {Object.keys(errors).length > 0 ? (
          <p className="rounded-2xl border border-danger/25 bg-danger-soft/80 px-3 py-2 text-[12px] leading-4 text-danger backdrop-blur-xl">
            Periksa kembali isian yang ditandai.
          </p>
        ) : null}

        <Field label="Nama produk">
          <input
            className="field"
            value={draft.name}
            onChange={(event) => updateDraft({ name: event.target.value })}
            placeholder="Contoh: Brownies Panggang Sekat 20x20"
            autoFocus
          />
          {errors.name ? (
            <span className="mt-1 block text-[11.5px] text-danger">{errors.name}</span>
          ) : null}
        </Field>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Field label="Jumlah unit jual">
            <input
              className="field tnum"
              type="number"
              min="0"
              step="any"
              inputMode="decimal"
              value={draft.yieldQty}
              onChange={(event) => updateDraft({ yieldQty: event.target.value })}
            />
            {errors.yieldQty ? (
              <span className="mt-1 block text-[11.5px] text-danger">{errors.yieldQty}</span>
            ) : null}
          </Field>
          <Field label="Satuan jual">
            <input
              className="field"
              value={draft.yieldUnit}
              onChange={(event) => updateDraft({ yieldUnit: event.target.value })}
              placeholder="loyang / box / pcs"
            />
            {errors.yieldUnit ? (
              <span className="mt-1 block text-[11.5px] text-danger">{errors.yieldUnit}</span>
            ) : null}
          </Field>
          <Field label="Target margin (%)">
            <input
              className="field tnum"
              type="number"
              min="1"
              max="99"
              step="any"
              inputMode="decimal"
              value={draft.targetMargin}
              onChange={(event) => updateDraft({ targetMargin: event.target.value })}
            />
            {errors.targetMargin ? (
              <span className="mt-1 block text-[11.5px] text-danger">{errors.targetMargin}</span>
            ) : null}
          </Field>
          <Field label={`Harga jual / ${draft.yieldUnit || "unit"}`}>
            <input
              className="field tnum"
              type="number"
              min="0"
              step="any"
              inputMode="decimal"
              value={draft.sellingPrice}
              onChange={(event) => updateDraft({ sellingPrice: event.target.value })}
              placeholder="65000"
            />
            {errors.sellingPrice ? (
              <span className="mt-1 block text-[11.5px] text-danger">{errors.sellingPrice}</span>
            ) : null}
          </Field>
        </div>

        <Field
          label="Catatan hasil (opsional)"
          hint="Contoh: 25 potong, 1 loyang tulban, isi 3 kue + air."
        >
          <input
            className="field"
            value={draft.yieldNote}
            onChange={(event) => updateDraft({ yieldNote: event.target.value })}
            placeholder="25 potong"
          />
        </Field>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field
            label={`Biaya kemasan / ${draft.yieldUnit || "unit"}`}
            hint="Dus, mika, dan stiker. Dikalikan jumlah hasil jadi."
          >
            <input
              className="field tnum"
              type="number"
              min="0"
              step="any"
              inputMode="decimal"
              value={draft.packagingPerUnit}
              onChange={(event) => updateDraft({ packagingPerUnit: event.target.value })}
            />
          </Field>
          <Field
            label="Gas / listrik per adonan"
            hint="Biaya tambahan di luar bahan. Kosongkan jika gas sudah masuk komposisi."
          >
            <input
              className="field tnum"
              type="number"
              min="0"
              step="any"
              inputMode="decimal"
              value={draft.energyCost}
              onChange={(event) => updateDraft({ energyCost: event.target.value })}
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_260px]">
          {/* Ingredient composition */}
          <div>
            <div className="mb-2 flex items-center justify-between gap-3">
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                Komposisi bahan
              </h3>
              <Button variant="secondary" size="sm" onClick={addItem}>
                Tambah bahan
              </Button>
            </div>

            {draft.items.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/60 bg-white/30 px-4 py-8 text-center backdrop-blur-xl">
                <p className="text-[12.5px] text-muted">
                  Belum ada bahan. Tambahkan bahan dari master untuk menghitung HPP.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {draft.items.map((item) => {
                  const ingredient = ingredientMap.get(item.ingredientId);
                  const baseUnit = ingredient ? baseUnitOf(ingredient.purchaseUnit) : "gram";
                  const qty = parseNumber(item.qty);
                  const lineCost =
                    ingredient && qty > 0 ? qty * pricePerBaseOf(ingredient) : 0;
                  const usedElsewhere = new Set(
                    draft.items
                      .filter((other) => other.id !== item.id)
                      .map((other) => other.ingredientId),
                  );
                  return (
                    <div
                      key={item.id}
                      className="animate-slide-up rounded-2xl border border-white/60 bg-white/45 p-3 backdrop-blur-xl transition-shadow hover:shadow-sm"
                    >
                      <div className="flex items-center gap-2">
                        <select
                          className="field h-9 min-w-0 flex-1"
                          value={item.ingredientId}
                          onChange={(event) =>
                            updateItem(item.id, { ingredientId: event.target.value })
                          }
                          aria-label="Pilih bahan"
                        >
                          {data.ingredients.map((option) => (
                            <option
                              key={option.id}
                              value={option.id}
                              disabled={usedElsewhere.has(option.id)}
                            >
                              {option.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          aria-label="Hapus bahan dari komposisi"
                          className="cursor-pointer h-9 shrink-0 rounded-full px-2.5 text-[11.5px] font-medium text-muted transition-colors hover:bg-danger-soft/70 hover:text-danger active:scale-95"
                        >
                          Hapus
                        </button>
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <input
                          className="field tnum h-9 w-24"
                          type="number"
                          min="0"
                          step="any"
                          inputMode="decimal"
                          value={item.qty}
                          onChange={(event) =>
                            updateItem(item.id, { qty: event.target.value })
                          }
                          placeholder="0"
                          aria-label="Takaran pakai"
                        />
                        <span className="text-[11.5px] text-muted">{baseUnit}</span>
                        <span className="tnum ml-auto text-[12.5px] font-semibold text-ink">
                          {formatRupiah(lineCost)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            {errors.items ? (
              <p className="mt-1.5 text-[11.5px] text-danger">{errors.items}</p>
            ) : null}
          </div>

          {/* HPP summary sidebar */}
          <aside
            className={cn(
              "glass rounded-3xl p-4 transition-all duration-300",
              hppFlash && "animate-highlight",
            )}
          >
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.09em] text-muted">
              Ringkasan HPP
            </p>
            <dl className="mt-2 divide-y divide-white/40">
              <SummaryRow label="Biaya bahan" value={formatRupiah(cost.ingredientCost)} />
              <SummaryRow label="Gas / listrik" value={formatRupiah(parsedRecipe.energyCost)} />
              <SummaryRow
                label={`Kemasan (${parsedRecipe.yieldQty || 0} unit)`}
                value={formatRupiah(cost.packagingTotal)}
              />
              <SummaryRow label="Total modal adonan" value={formatRupiah(cost.hppBatch)} bold />
              <SummaryRow label="Pendapatan / adonan" value={formatRupiah(cost.revenueBatch)} />
              <SummaryRow
                label="Laba / adonan"
                value={formatRupiah(cost.profitBatch)}
                valueClass={cost.profitBatch < 0 ? "text-danger" : "text-accent"}
              />
            </dl>

            {/* HPP per unit */}
            <div className="mt-3 rounded-2xl border border-accent/20 bg-accent-soft/70 px-3 py-2.5 backdrop-blur-xl">
              <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-accent/70">
                HPP per {draft.yieldUnit || "unit"}
              </p>
              <p className="tnum mt-1 text-[24px] font-semibold leading-none tracking-[-0.025em] text-accent">
                {formatRupiah(cost.hppPerUnit)}
              </p>
              {parsedRecipe.yieldQty > 1 ? (
                <p className="tnum mt-1 text-[11px] text-accent/60">
                  total adonan {formatRupiah(cost.hppBatch)}
                </p>
              ) : null}
            </div>

            {/* Margin & status */}
            <div className="mt-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-muted">Margin aktual</span>
                <span className="tnum text-[13px] font-semibold text-ink">
                  {formatPercent(cost.margin)}
                </span>
              </div>
              {/* Margin bar */}
              <div className="h-1.5 overflow-hidden rounded-full bg-ink/10">
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-500",
                    cost.status === "AMAN" ? "bg-accent" : cost.status === "MENIPIS" ? "bg-warn" : "bg-danger",
                  )}
                  style={{ width: `${Math.min(100, Math.max(0, cost.margin))}%` }}
                />
              </div>
              <div className="flex items-center justify-between">
                <StatusBadge status={cost.status} />
                <span className="tnum text-[10.5px] text-faint">
                  target {formatPercent(parsedRecipe.targetMargin)}
                </span>
              </div>
            </div>

            {/* Suggested price */}
            <div className="mt-3 border-t border-white/40 pt-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-muted">Saran harga jual</span>
                <span className="tnum text-[13px] font-semibold text-ink">
                  {formatRupiah(cost.suggestedPrice)}
                </span>
              </div>
              <p className="mt-1 text-right text-[10px] leading-4 text-faint">
                per {draft.yieldUnit || "unit"} · target {formatPercent(parsedRecipe.targetMargin)}, dibulatkan ke kelipatan Rp 500
              </p>
            </div>

            {/* Warning: selling price below HPP */}
            {parsedRecipe.sellingPrice > 0 &&
            parsedRecipe.sellingPrice < cost.hppPerUnit ? (
              <div className="mt-3 rounded-2xl border border-danger/25 bg-danger-soft/80 px-3 py-2 backdrop-blur-xl">
                <p className="text-[10.5px] leading-4 text-danger">
                  Harga jual saat ini di bawah HPP. Produk berpotensi rugi.
                </p>
              </div>
            ) : null}
          </aside>
        </div>
      </form>
    </Modal>
  );
}

function SummaryRow({
  label,
  value,
  bold,
  valueClass,
}: {
  label: string;
  value: string;
  bold?: boolean;
  valueClass?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2 py-1.5">
      <dt className={cn("text-[11.5px]", bold ? "font-semibold text-ink" : "text-muted")}>
        {label}
      </dt>
      <dd className={cn("tnum text-[12px] font-medium", valueClass ?? (bold ? "text-ink" : "text-ink"))}>
        {value}
      </dd>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  baseUnitOf,
  computeRecipe,
  createId,
  parseInputNumber,
  pricePerBaseOf,
} from "@/lib/calc";
import { formatPercent, formatRupiah } from "@/lib/format";
import { useApp } from "@/lib/store";
import type { Recipe } from "@/lib/types";
import { validateRecipeDraft } from "@/lib/validation";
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
  const [showFormula, setShowFormula] = useState(false);
  const prevHppRef = useRef<number | null>(null);
  const [hppFlash, setHppFlash] = useState(false);

  const parsedRecipe = useMemo<Recipe>(() => {
    const now = new Date().toISOString();
    return {
      id: recipe?.id ?? "draft",
      name: draft.name,
      yieldQty: parseInputNumber(draft.yieldQty),
      yieldUnit: draft.yieldUnit,
      yieldNote: draft.yieldNote,
      targetMargin: parseInputNumber(draft.targetMargin),
      sellingPrice: parseInputNumber(draft.sellingPrice),
      packagingPerUnit: parseInputNumber(draft.packagingPerUnit),
      energyCost: parseInputNumber(draft.energyCost),
      items: draft.items.map((item) => ({
        id: item.id,
        ingredientId: item.ingredientId,
        qty: parseInputNumber(item.qty),
      })),
      prevHpp: recipe?.prevHpp ?? null,
      createdAt: recipe?.createdAt ?? now,
      updatedAt: now,
    };
  }, [draft, recipe]);

  const cost = useMemo(
    () => computeRecipe(parsedRecipe, data.ingredients),
    [parsedRecipe, data.ingredients],
  );

  // Trigger highlight animation cleanly outside render
  useEffect(() => {
    const prev = prevHppRef.current;
    prevHppRef.current = cost.hppPerUnit;
    if (prev === null || Math.abs(cost.hppPerUnit - prev) <= 1) return;

    const startTimer = window.setTimeout(() => setHppFlash(true), 0);
    const endTimer = window.setTimeout(() => setHppFlash(false), 1200);
    return () => {
      window.clearTimeout(startTimer);
      window.clearTimeout(endTimer);
    };
  }, [cost.hppPerUnit]);

  const ingredientMap = useMemo(
    () =>
      new Map(data.ingredients.map((ingredient) => [ingredient.id, ingredient])),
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
      notify(
        data.ingredients.length === 0
          ? "Master bahan baku masih kosong. Tambahkan bahan di tab Bahan Baku terlebih dahulu."
          : "Semua bahan sudah masuk ke komposisi.",
        "warning",
      );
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

  function applySuggestedInForm() {
    if (cost.suggestedPrice <= 0) return;
    updateDraft({ sellingPrice: String(cost.suggestedPrice) });
    notify(
      `Harga jual diisi dengan saran ${formatRupiah(cost.suggestedPrice)}.`,
      "success",
    );
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validated = validateRecipeDraft(draft);
    if (!validated.ok) {
      setErrors(validated.errors);
      return;
    }

    const now = new Date().toISOString();
    const next: Recipe = {
      id: recipe?.id ?? createId("rec"),
      ...validated.value,
      prevHpp: recipe?.prevHpp ?? null,
      createdAt: recipe?.createdAt ?? now,
      updatedAt: now,
    };

    saveRecipe(next);
    notify(`Resep ${next.name} berhasil disimpan.`, "success");
    onClose();
  }

  const unitLabel = draft.yieldUnit.trim() || "unit";

  return (
    <Modal
      open
      onClose={onClose}
      wide
      title={recipe ? "Ubah resep" : "Tambah resep"}
      description="Susun komposisi untuk satu kali adonan. HPP, margin, dan saran harga dihitung langsung saat Anda mengetik."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Batal
          </Button>
          <Button variant="primary" type="submit" form="recipe-form">
            Simpan resep
          </Button>
        </>
      }
    >
      <form id="recipe-form" noValidate onSubmit={handleSubmit} className="space-y-5">
        {Object.keys(errors).length > 0 ? (
          <p className="rounded-2xl border border-danger/25 bg-danger-soft/80 px-3 py-2 text-[12px] leading-4 text-danger backdrop-blur-xl">
            Periksa kembali isian yang ditandai merah di bawah ini.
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
            <span className="mt-1 block text-[11.5px] text-danger">
              {errors.name}
            </span>
          ) : null}
        </Field>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Field
            label="Jumlah unit jual"
            tip="Berapa banyak produk siap jual yang dihasilkan dari satu kali adonan (misal 1 loyang atau 20 potong)."
          >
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
              <span className="mt-1 block text-[11.5px] text-danger">
                {errors.yieldQty}
              </span>
            ) : null}
          </Field>
          <Field label="Satuan jual">
            <input
              className="field"
              value={draft.yieldUnit}
              onChange={(event) =>
                updateDraft({ yieldUnit: event.target.value })
              }
              placeholder="loyang / box / pcs"
            />
            {errors.yieldUnit ? (
              <span className="mt-1 block text-[11.5px] text-danger">
                {errors.yieldUnit}
              </span>
            ) : null}
          </Field>
          <Field
            label="Target margin (%)"
            tip="Persentase keuntungan yang diinginkan dari harga jual (antara 1% hingga 95%). Umumnya UMKM kue memakai 30–45%."
          >
            <input
              className="field tnum"
              type="number"
              min="1"
              max="95"
              step="any"
              inputMode="decimal"
              value={draft.targetMargin}
              onChange={(event) =>
                updateDraft({ targetMargin: event.target.value })
              }
            />
            {errors.targetMargin ? (
              <span className="mt-1 block text-[11.5px] text-danger">
                {errors.targetMargin}
              </span>
            ) : null}
          </Field>
          <Field label={`Harga jual / ${unitLabel}`}>
            <input
              className="field tnum"
              type="number"
              min="0"
              step="any"
              inputMode="decimal"
              value={draft.sellingPrice}
              onChange={(event) =>
                updateDraft({ sellingPrice: event.target.value })
              }
              placeholder="65000"
            />
            {errors.sellingPrice ? (
              <span className="mt-1 block text-[11.5px] text-danger">
                {errors.sellingPrice}
              </span>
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
          {errors.yieldNote ? (
            <span className="mt-1 block text-[11.5px] text-danger">
              {errors.yieldNote}
            </span>
          ) : null}
        </Field>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field
            label={`Biaya kemasan / ${unitLabel}`}
            hint="Dus, mika, dan stiker per unit jual (otomatis dikalikan jumlah unit)."
            tip="Jika 1 adonan menghasilkan 10 box dan 1 dus seharga Rp 2.500, isi 2500 di sini. Total kemasan menjadi Rp 25.000."
          >
            <input
              className="field tnum"
              type="number"
              min="0"
              step="any"
              inputMode="decimal"
              value={draft.packagingPerUnit}
              onChange={(event) =>
                updateDraft({ packagingPerUnit: event.target.value })
              }
            />
            {errors.packagingPerUnit ? (
              <span className="mt-1 block text-[11.5px] text-danger">
                {errors.packagingPerUnit}
              </span>
            ) : null}
          </Field>
          <Field
            label="Gas / listrik per adonan"
            hint="Biaya tambahan di luar bahan. Isi 0 jika gas sudah masuk komposisi."
            tip="Perkiraan biaya oven listrik, mixer, atau tenaga tambahan untuk satu kali proses pembuatan adonan."
          >
            <input
              className="field tnum"
              type="number"
              min="0"
              step="any"
              inputMode="decimal"
              value={draft.energyCost}
              onChange={(event) =>
                updateDraft({ energyCost: event.target.value })
              }
            />
            {errors.energyCost ? (
              <span className="mt-1 block text-[11.5px] text-danger">
                {errors.energyCost}
              </span>
            ) : null}
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_270px]">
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
                  Belum ada bahan. Tekan{" "}
                  <span className="font-semibold text-ink">Tambah bahan</span>{" "}
                  untuk memasukkan bahan baku dan takarannya.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {draft.items.map((item) => {
                  const ingredient = ingredientMap.get(item.ingredientId);
                  const baseUnit = ingredient
                    ? baseUnitOf(ingredient.purchaseUnit)
                    : "gram";
                  const qty = parseInputNumber(item.qty);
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
                            updateItem(item.id, {
                              ingredientId: event.target.value,
                            })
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
                          aria-label={`Hapus ${ingredient?.name ?? "bahan"} dari komposisi`}
                          className="h-9 shrink-0 cursor-pointer rounded-full px-2.5 text-[11.5px] font-medium text-muted transition-colors hover:bg-danger-soft/70 hover:text-danger active:scale-95"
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
                          aria-label={`Takaran pakai ${ingredient?.name ?? "bahan"}`}
                        />
                        <span className="text-[11.5px] text-muted">
                          {baseUnit}
                        </span>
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
              <p className="mt-1.5 text-[11.5px] text-danger">
                {errors.items}
              </p>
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
              <SummaryRow
                label="Biaya bahan"
                value={formatRupiah(cost.ingredientCost)}
              />
              <SummaryRow
                label="Gas / listrik"
                value={formatRupiah(Math.max(0, parsedRecipe.energyCost))}
              />
              <SummaryRow
                label={`Kemasan (${parsedRecipe.yieldQty > 0 ? parsedRecipe.yieldQty : 1} ${unitLabel})`}
                value={formatRupiah(cost.packagingTotal)}
              />
              <SummaryRow
                label="Total modal adonan"
                value={formatRupiah(cost.hppBatch)}
                bold
              />
              <SummaryRow
                label="Pendapatan / adonan"
                value={formatRupiah(cost.revenueBatch)}
              />
              <SummaryRow
                label="Laba / adonan"
                value={formatRupiah(cost.profitBatch)}
                valueClass={cost.profitBatch < 0 ? "text-danger" : "text-accent"}
              />
            </dl>

            {/* HPP per unit */}
            <div className="mt-3 rounded-2xl border border-accent/20 bg-accent-soft/70 px-3 py-2.5 backdrop-blur-xl">
              <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-accent/70">
                HPP per {unitLabel}
              </p>
              <p className="tnum mt-1 text-[24px] font-semibold leading-none tracking-[-0.025em] text-accent">
                {formatRupiah(cost.hppPerUnit)}
              </p>
              {parsedRecipe.yieldQty > 1 ? (
                <p className="tnum mt-1 text-[11px] text-accent/65">
                  total adonan {formatRupiah(cost.hppBatch)} ÷{" "}
                  {parsedRecipe.yieldQty} {unitLabel}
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
              <div className="h-1.5 overflow-hidden rounded-full bg-ink/10">
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-500",
                    cost.status === "AMAN"
                      ? "bg-accent"
                      : cost.status === "MENIPIS"
                        ? "bg-warn"
                        : "bg-danger",
                  )}
                  style={{
                    width: `${Math.min(100, Math.max(0, cost.margin))}%`,
                  }}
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
                per {unitLabel} · target {formatPercent(parsedRecipe.targetMargin)},
                dibulatkan ke kelipatan Rp 500
              </p>
              {cost.suggestedPrice > 0 &&
              Math.round(parsedRecipe.sellingPrice) !==
                Math.round(cost.suggestedPrice) ? (
                <Button
                  variant="edit"
                  size="sm"
                  className="mt-2 w-full"
                  onClick={applySuggestedInForm}
                >
                  Pakai saran harga ({formatRupiah(cost.suggestedPrice)})
                </Button>
              ) : null}
            </div>

            {/* Beginner-friendly formula explanation */}
            <div className="mt-3 border-t border-white/40 pt-2.5">
              <button
                type="button"
                onClick={() => setShowFormula((v) => !v)}
                aria-expanded={showFormula}
                className="cursor-pointer text-[11px] font-semibold text-accent hover:underline"
              >
                {showFormula
                  ? "Sembunyikan cara hitung"
                  : "Lihat cara hitung sederhana"}
              </button>
              {showFormula ? (
                <div className="mt-2 space-y-1.5 rounded-2xl bg-white/50 p-2.5 text-[10.5px] leading-4 text-muted">
                  <p>
                    <strong className="text-ink">1. HPP / unit:</strong> Total
                    modal ({formatRupiah(cost.hppBatch)}) ÷{" "}
                    {parsedRecipe.yieldQty > 0 ? parsedRecipe.yieldQty : 1}{" "}
                    {unitLabel} ={" "}
                    <strong className="text-ink">
                      {formatRupiah(cost.hppPerUnit)}
                    </strong>
                    .
                  </p>
                  <p>
                    <strong className="text-ink">2. Laba / unit:</strong> Harga
                    jual ({formatRupiah(parsedRecipe.sellingPrice)}) − HPP (
                    {formatRupiah(cost.hppPerUnit)}) ={" "}
                    <strong className="text-ink">
                      {formatRupiah(cost.profitPerUnit)}
                    </strong>
                    .
                  </p>
                  <p>
                    <strong className="text-ink">3. Margin:</strong> Laba ÷ Harga
                    jual × 100% ={" "}
                    <strong className="text-ink">
                      {formatPercent(cost.margin)}
                    </strong>
                    .
                  </p>
                  <p>
                    <strong className="text-ink">4. Saran harga:</strong> HPP ÷ (1
                    − target margin) agar untung bersih sesuai target.
                  </p>
                </div>
              ) : null}
            </div>

            {/* Warnings */}
            {parsedRecipe.sellingPrice === 0 ? (
              <div className="mt-3 rounded-2xl border border-warn/25 bg-warn-soft/80 px-3 py-2 backdrop-blur-xl">
                <p className="text-[10.5px] leading-4 text-[#7c3a06]">
                  Isi harga jual atau klik &ldquo;Pakai saran harga&rdquo; untuk
                  melihat proyeksi margin keuntungan Anda.
                </p>
              </div>
            ) : parsedRecipe.sellingPrice < cost.hppPerUnit ? (
              <div className="mt-3 rounded-2xl border border-danger/25 bg-danger-soft/80 px-3 py-2 backdrop-blur-xl">
                <p className="text-[10.5px] leading-4 text-danger">
                  Harga jual saat ini di bawah HPP. Produk berpotensi rugi{" "}
                  {formatRupiah(cost.hppPerUnit - parsedRecipe.sellingPrice)} per{" "}
                  {unitLabel}.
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
      <dt
        className={cn(
          "text-[11.5px]",
          bold ? "font-semibold text-ink" : "text-muted",
        )}
      >
        {label}
      </dt>
      <dd
        className={cn(
          "tnum text-[12px] font-medium",
          valueClass ?? "text-ink",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

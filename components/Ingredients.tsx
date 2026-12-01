"use client";

import { useMemo, useState } from "react";
import {
  baseUnitOf,
  parseInputNumber,
  pricePerBaseOf,
  PURCHASE_UNITS,
  recipesUsingIngredient,
  unitFactorOf,
} from "@/lib/calc";
import {
  formatDate,
  formatNumber,
  formatRupiah,
  formatRupiahPrecise,
  formatTime,
} from "@/lib/format";
import { localDateKey, type PriceSyncState } from "@/lib/prices";
import { useApp, type IngredientInput } from "@/lib/store";
import type { Category, Ingredient, Unit } from "@/lib/types";
import { validateIngredientDraft } from "@/lib/validation";
import {
  Button,
  EmptyState,
  Field,
  HelpTip,
  Modal,
  SectionHeading,
  cn,
} from "./ui";

const CATEGORIES: Category[] = [
  "Bahan Utama",
  "Kemasan",
  "Energi/Operasional",
];

interface Draft {
  name: string;
  category: Category;
  purchaseQty: string;
  purchaseUnit: Unit;
  purchasePrice: string;
}

const emptyDraft: Draft = {
  name: "",
  category: "Bahan Utama",
  purchaseQty: "",
  purchaseUnit: "gram",
  purchasePrice: "",
};

function draftFrom(ingredient: Ingredient): Draft {
  return {
    name: ingredient.name,
    category: ingredient.category,
    purchaseQty: String(ingredient.purchaseQty),
    purchaseUnit: ingredient.purchaseUnit,
    purchasePrice: String(ingredient.purchasePrice),
  };
}

export function Ingredients() {
  const {
    data,
    updateIngredient,
    deleteIngredient,
    notify,
    priceSync,
    priceSyncing,
    autoPriceSync,
    setAutoPriceSync,
    syncPrices,
  } = useApp();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category | "Semua">("Semua");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Ingredient | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [deleteTarget, setDeleteTarget] = useState<Ingredient | null>(null);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return data.ingredients.filter((ingredient) => {
      const matchQuery =
        normalized.length === 0 ||
        ingredient.name.toLowerCase().includes(normalized) ||
        ingredient.category.toLowerCase().includes(normalized);
      const matchCategory =
        category === "Semua" || ingredient.category === category;
      return matchQuery && matchCategory;
    });
  }, [data.ingredients, query, category]);

  const usage = useMemo(() => {
    const map = new Map<string, number>();
    for (const ingredient of data.ingredients) {
      map.set(
        ingredient.id,
        recipesUsingIngredient(data.recipes, ingredient.id).length,
      );
    }
    return map;
  }, [data.ingredients, data.recipes]);

  const deleteUsedIn = useMemo(
    () =>
      deleteTarget
        ? recipesUsingIngredient(data.recipes, deleteTarget.id)
        : [],
    [data.recipes, deleteTarget],
  );

  function openAdd() {
    setEditing(null);
    setDraft(emptyDraft);
    setErrors({});
    setEditorOpen(true);
  }

  function openEdit(ingredient: Ingredient) {
    setEditing(ingredient);
    setDraft(draftFrom(ingredient));
    setErrors({});
    setEditorOpen(true);
  }

  function closeEditor() {
    setEditorOpen(false);
    setEditing(null);
    setErrors({});
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validated = validateIngredientDraft(draft);
    if (!validated.ok) {
      setErrors(validated.errors);
      return;
    }

    const input: IngredientInput = validated.value;
    const result = updateIngredient(input, editing?.id);

    if (!editing) {
      notify(`Bahan ${input.name} ditambahkan.`, "success");
    } else if (result.priceChanged && result.affected > 0) {
      notify(
        `Harga ${input.name} diperbarui. ${result.affected} resep otomatis dihitung ulang.`,
        "warning",
      );
    } else if (result.priceChanged) {
      notify(`Harga ${input.name} diperbarui.`, "success");
    } else {
      notify(`Bahan ${input.name} diperbarui.`, "success");
    }

    closeEditor();
  }

  function confirmDelete() {
    if (!deleteTarget) return;
    const result = deleteIngredient(deleteTarget.id);
    if (!result.ok) {
      notify(result.reason ?? "Bahan tidak dapat dihapus.", "danger");
    } else {
      notify(`Bahan ${deleteTarget.name} dihapus.`, "success");
    }
    setDeleteTarget(null);
  }

  // Preview konversi
  const previewQty = Math.max(0, parseInputNumber(draft.purchaseQty));
  const previewPrice = Math.max(0, parseInputNumber(draft.purchasePrice));
  const previewBaseQty = previewQty * unitFactorOf(draft.purchaseUnit);
  const previewPerBase = previewBaseQty > 0 ? previewPrice / previewBaseQty : 0;
  const previewUnit = baseUnitOf(draft.purchaseUnit);

  return (
    <div className="space-y-6">
      <SectionHeading
        kicker="Inventaris harga pasar"
        title="Master bahan baku"
        description="Catat harga kemasan yang Anda beli di pasar atau toko bahan. Sistem mengonversi otomatis ke satuan dasar (gram, ml, atau pcs) dan memperbarui semua resep terkait."
        actions={
          <Button variant="primary" onClick={openAdd}>
            Tambah bahan
          </Button>
        }
      />

      <PriceSyncBar
        state={priceSync}
        syncing={priceSyncing}
        auto={autoPriceSync}
        onToggleAuto={setAutoPriceSync}
        onSync={() => void syncPrices({ manual: true })}
      />

      {/* Filter bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Cari nama bahan…"
          className="field h-9 w-full sm:max-w-xs"
          aria-label="Cari bahan"
        />
        <div className="-mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-0.5">
          {(["Semua", ...CATEGORIES] as Array<Category | "Semua">).map(
            (item) => (
              <button
                key={item}
                type="button"
                onClick={() => setCategory(item)}
                className={cn(
                  "h-8 cursor-pointer whitespace-nowrap rounded-full border px-3 text-[12px] font-medium transition-all duration-200 active:scale-[0.97]",
                  category === item
                    ? "border-accent bg-accent text-white shadow-lg shadow-accent/20"
                    : "border-white/60 bg-white/45 text-muted backdrop-blur-xl hover:border-white/90 hover:bg-white/65 hover:text-ink",
                )}
              >
                {item}
              </button>
            ),
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Bahan tidak ditemukan"
          description={
            query || category !== "Semua"
              ? "Tidak ada bahan yang cocok dengan pencarian atau kategori saat ini."
              : "Tambahkan bahan baku pertama Anda ke master."
          }
          action={
            query || category !== "Semua" ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setQuery("");
                  setCategory("Semua");
                }}
              >
                Tampilkan semua bahan
              </Button>
            ) : (
              <Button variant="primary" onClick={openAdd}>
                Tambah bahan
              </Button>
            )
          }
        />
      ) : (
        <div className="glass overflow-hidden rounded-3xl">
          {/* Desktop table */}
          <div className="hidden md:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-white/50 bg-white/35">
                  <th className="w-[30%] px-3 py-2.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                    Bahan
                  </th>
                  <th className="w-[15%] px-3 py-2.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                    Kemasan beli
                  </th>
                  <th className="w-[15%] px-3 py-2.5 text-right text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                    Harga beli
                  </th>
                  <th className="w-[17%] px-3 py-2.5 text-right text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                    <span className="inline-flex items-center justify-end gap-1">
                      Harga / satuan dasar
                      <HelpTip
                        label="Penjelasan harga per satuan dasar"
                        text="Harga kemasan dibagi jumlah isi terkecil (misal 1 kg = 1.000 gram). Nilai inilah yang dikalikan dengan takaran di resep."
                      />
                    </span>
                  </th>
                  <th className="w-[12%] px-3 py-2.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                    Dipakai
                  </th>
                  <th className="w-[11%] px-3 py-2.5 text-right text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((ingredient) => {
                  const perBase = pricePerBaseOf(ingredient);
                  const baseUnit = baseUnitOf(ingredient.purchaseUnit);
                  return (
                    <tr
                      key={ingredient.id}
                      className="border-b border-white/40 transition-colors duration-150 last:border-0 hover:bg-white/30"
                    >
                      <td className="px-3 py-3.5 align-top">
                        <p className="text-[13px] font-semibold leading-5 text-ink">
                          {ingredient.name}
                        </p>
                        <p className="mt-0.5 text-[11px] text-faint">
                          {ingredient.category}
                        </p>
                      </td>
                      <td className="tnum px-3 py-3.5 text-[12.5px] text-muted">
                        {formatNumber(ingredient.purchaseQty)}{" "}
                        {ingredient.purchaseUnit}
                      </td>
                      <td className="tnum px-3 py-3.5 text-right text-[12.5px] text-ink">
                        {formatRupiah(ingredient.purchasePrice)}
                      </td>
                      <td className="px-3 py-3.5 text-right">
                        <p className="tnum text-[13px] font-semibold text-accent">
                          {formatRupiahPrecise(perBase)}
                          <span className="font-normal text-muted">
                            {" "}
                            / {baseUnit}
                          </span>
                        </p>
                        <p className="tnum mt-0.5 text-[10.5px] text-faint">
                          {formatTime(ingredient.updatedAt)}
                        </p>
                      </td>
                      <td className="tnum px-3 py-3.5 text-[12.5px] text-muted">
                        {usage.get(ingredient.id) ?? 0} resep
                      </td>
                      <td className="px-3 py-3.5">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="edit"
                            size="sm"
                            onClick={() => openEdit(ingredient)}
                            aria-label={`Ubah bahan ${ingredient.name}`}
                          >
                            Ubah
                          </Button>
                          <Button
                            variant="dangerSolid"
                            size="sm"
                            onClick={() => setDeleteTarget(ingredient)}
                            aria-label={`Hapus bahan ${ingredient.name}`}
                          >
                            Hapus
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="divide-y divide-white/40 md:hidden">
            {filtered.map((ingredient) => {
              const perBase = pricePerBaseOf(ingredient);
              const baseUnit = baseUnitOf(ingredient.purchaseUnit);
              return (
                <article key={ingredient.id} className="px-4 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-[13.5px] font-semibold leading-5 text-ink">
                        {ingredient.name}
                      </h3>
                      <p className="mt-0.5 text-[10.5px] text-faint">
                        {ingredient.category}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="tnum text-[13px] font-semibold text-accent">
                        {formatRupiahPrecise(perBase)}
                      </p>
                      <p className="text-[10.5px] font-normal text-muted">
                        / {baseUnit}
                      </p>
                    </div>
                  </div>

                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-white/40 pt-3">
                    <div>
                      <dt className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-muted">
                        Kemasan beli
                      </dt>
                      <dd className="tnum mt-0.5 text-[12.5px] text-ink">
                        {formatNumber(ingredient.purchaseQty)}{" "}
                        {ingredient.purchaseUnit}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-muted">
                        Harga beli
                      </dt>
                      <dd className="tnum mt-0.5 text-[12.5px] text-ink">
                        {formatRupiah(ingredient.purchasePrice)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-muted">
                        Dipakai
                      </dt>
                      <dd className="tnum mt-0.5 text-[12.5px] text-ink">
                        {usage.get(ingredient.id) ?? 0} resep
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-muted">
                        Diperbarui
                      </dt>
                      <dd className="mt-0.5 text-[11px] text-muted">
                        {formatTime(ingredient.updatedAt)}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-3 flex gap-2">
                    <Button
                      variant="edit"
                      size="sm"
                      className="flex-1"
                      onClick={() => openEdit(ingredient)}
                      aria-label={`Perbarui harga ${ingredient.name}`}
                    >
                      Perbarui harga
                    </Button>
                    <Button
                      variant="dangerSolid"
                      size="sm"
                      onClick={() => setDeleteTarget(ingredient)}
                      aria-label={`Hapus bahan ${ingredient.name}`}
                    >
                      Hapus
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* Add/Edit modal */}
      <Modal
        open={editorOpen}
        onClose={closeEditor}
        title={editing ? "Perbarui bahan" : "Tambah bahan"}
        description={
          editing
            ? "Ubah harga beli saat belanja mingguan. Semua resep terkait otomatis dihitung ulang."
            : "Masukkan data kemasan yang biasa Anda beli di pasar atau toko bahan."
        }
        footer={
          <>
            <Button variant="ghost" onClick={closeEditor}>
              Batal
            </Button>
            <Button variant="primary" type="submit" form="ingredient-form">
              {editing ? "Simpan perubahan" : "Tambah bahan"}
            </Button>
          </>
        }
      >
        <form id="ingredient-form" noValidate onSubmit={handleSubmit} className="space-y-4">
          <Field label="Nama bahan">
            <input
              className="field"
              value={draft.name}
              onChange={(event) =>
                setDraft((current) => ({ ...current, name: event.target.value }))
              }
              placeholder="Contoh: Telur Ayam Negeri"
              autoFocus
            />
            {errors.name ? (
              <span className="mt-1 block text-[11.5px] text-danger">
                {errors.name}
              </span>
            ) : null}
          </Field>

          <Field
            label="Kategori"
            tip="Gunakan Bahan Utama untuk bahan adonan, Kemasan untuk dus/mika, dan Energi/Operasional untuk gas atau listrik."
          >
            <select
              className="field"
              value={draft.category}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  category: event.target.value as Category,
                }))
              }
            >
              {CATEGORIES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field
              label="Jumlah beli"
              hint="Misal: 1 untuk 1 kg, atau 250 untuk kemasan 250 gr."
            >
              <input
                className="field tnum"
                type="number"
                min="0"
                step="any"
                inputMode="decimal"
                value={draft.purchaseQty}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    purchaseQty: event.target.value,
                  }))
                }
                placeholder="1000"
              />
              {errors.purchaseQty ? (
                <span className="mt-1 block text-[11.5px] text-danger">
                  {errors.purchaseQty}
                </span>
              ) : null}
            </Field>
            <Field label="Satuan beli">
              <select
                className="field"
                value={draft.purchaseUnit}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    purchaseUnit: event.target.value as Unit,
                  }))
                }
              >
                {PURCHASE_UNITS.map((unit) => (
                  <option key={unit} value={unit}>
                    {unit}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="Harga beli total">
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[12px] text-muted">
                Rp
              </span>
              <input
                className="field tnum pl-9"
                type="number"
                min="0"
                step="any"
                inputMode="decimal"
                value={draft.purchasePrice}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    purchasePrice: event.target.value,
                  }))
                }
                placeholder="28000"
              />
            </div>
            {errors.purchasePrice ? (
              <span className="mt-1 block text-[11.5px] text-danger">
                {errors.purchasePrice}
              </span>
            ) : null}
          </Field>

          {/* Conversion preview */}
          <div className="rounded-2xl border border-accent/20 bg-accent-soft/70 px-3.5 py-3 backdrop-blur-xl">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-accent/70">
              Hasil konversi otomatis
            </p>
            <p className="tnum mt-2 text-[20px] font-semibold text-accent">
              {formatRupiahPrecise(previewPerBase)}
              <span className="text-[13px] font-normal text-accent/60">
                {" "}
                / {previewUnit}
              </span>
            </p>
            <p className="tnum mt-1.5 text-[11.5px] leading-4 text-accent/70">
              {formatNumber(previewQty)} {draft.purchaseUnit} ={" "}
              {formatNumber(previewBaseQty)} {previewUnit}
              {editing ? (
                <>
                  {" "}
                  · dipakai di{" "}
                  {recipesUsingIngredient(data.recipes, editing.id).length}{" "}
                  resep
                </>
              ) : null}
            </p>
            <p className="mt-1.5 text-[11px] leading-4 text-accent/75">
              Saat dipakai di resep, takaran {previewUnit} otomatis dikalikan
              harga satuan dasar ini.
            </p>
          </div>
        </form>
      </Modal>

      {/* Delete confirmation */}
      <Modal
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title="Hapus bahan?"
        description={
          deleteTarget
            ? `${deleteTarget.name} akan dihapus dari master bahan.`
            : undefined
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
              Batal
            </Button>
            {deleteUsedIn.length === 0 ? (
              <Button variant="danger" onClick={confirmDelete}>
                Hapus bahan
              </Button>
            ) : null}
          </>
        }
      >
        {deleteUsedIn.length > 0 ? (
          <div className="rounded-2xl border border-warn/25 bg-warn-soft/80 px-4 py-3.5">
            <p className="text-[13px] font-semibold text-[#7c3a06]">
              Bahan tidak dapat dihapus dulu
            </p>
            <p className="mt-1 text-[12.5px] leading-5 text-[#7c3a06]/85">
              Bahan ini masih digunakan di {deleteUsedIn.length} resep berikut.
              Hapus bahan dari komposisi resep terkait terlebih dahulu agar
              perhitungan HPP tetap akurat:
            </p>
            <ul className="mt-2 list-disc space-y-0.5 pl-5 text-[12px] font-medium text-[#7c3a06]">
              {deleteUsedIn.map((rec) => (
                <li key={rec.id}>{rec.name}</li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-[13px] leading-5 text-muted">
            Bahan ini belum digunakan oleh resep mana pun, sehingga aman untuk
            dihapus secara permanen.
          </p>
        )}
      </Modal>
    </div>
  );
}

function PriceSyncBar({
  state,
  syncing,
  auto,
  onToggleAuto,
  onSync,
}: {
  state: PriceSyncState | null;
  syncing: boolean;
  auto: boolean;
  onToggleAuto: (value: boolean) => void;
  onSync: () => void;
}) {
  const isToday = state?.lastSyncDate === localDateKey();
  const sourceLabel =
    state?.source === "api" ? "API harga pasar" : "Simulasi harian";
  const detail = state
    ? `${sourceLabel} · ${state.changed} bahan disesuaikan`
    : "Otomatis setiap hari";

  return (
    <div className="glass flex flex-col gap-3 rounded-3xl px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-xl",
            state?.error
              ? "bg-danger-soft text-danger"
              : "bg-accent-soft text-accent",
          )}
        >
          <SyncIcon
            className={cn("size-[18px]", syncing && "animate-spin")}
          />
        </span>
        <div className="min-w-0">
          <p className="text-[12.5px] font-semibold text-ink">
            {state
              ? `Harga diperbarui ${isToday ? "hari ini" : formatDate(state.syncedAt)}`
              : "Harga pasar belum disinkronkan"}
          </p>
          <p className="mt-0.5 text-[11px] leading-4 text-muted">
            {state?.error ? state.error : detail}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        <button
          type="button"
          role="switch"
          aria-checked={auto}
          aria-label="Sinkronisasi harga otomatis harian"
          onClick={() => onToggleAuto(!auto)}
          className={cn(
            "relative h-5 w-9 cursor-pointer rounded-full border transition-colors",
            auto
              ? "border-accent/30 bg-accent"
              : "border-line-strong bg-white/60",
          )}
        >
          <span
            className={cn(
              "absolute top-0.5 size-3.5 rounded-full bg-white shadow-sm transition-transform",
              auto ? "translate-x-[18px]" : "translate-x-0.5",
            )}
          />
        </button>
        <span className="text-[11px] font-medium text-muted">Otomatis</span>
        <Button
          variant="secondary"
          size="sm"
          onClick={onSync}
          disabled={syncing}
        >
          {syncing ? "Memperbarui…" : "Perbarui sekarang"}
        </Button>
      </div>
    </div>
  );
}

function SyncIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      <path d="M21 12a9 9 0 0 1-15.5 6.2L3 16" />
      <path d="M3 21v-5h5" />
      <path d="M3 12A9 9 0 0 1 18.5 5.8L21 8" />
      <path d="M21 3v5h-5" />
    </svg>
  );
}

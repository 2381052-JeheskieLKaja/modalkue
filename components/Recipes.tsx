"use client";

import { useMemo, useState } from "react";
import { computeRecipe } from "@/lib/calc";
import { formatPercent, formatRupiah } from "@/lib/format";
import { useApp } from "@/lib/store";
import type { MarginStatus, Recipe } from "@/lib/types";
import { RecipeEditor } from "./RecipeEditor";
import {
  Button,
  EmptyState,
  Modal,
  SectionHeading,
  StatusBadge,
  cn,
} from "./ui";

const STATUS_FILTERS: Array<{ id: MarginStatus | "Semua"; label: string }> = [
  { id: "Semua", label: "Semua" },
  { id: "AMAN", label: "Aman" },
  { id: "MENIPIS", label: "Menipis" },
  { id: "KRITIS", label: "Kritis" },
];

export function Recipes() {
  const { data, deleteRecipe, applySuggestedPrice, notify } = useApp();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<MarginStatus | "Semua">(
    "Semua",
  );
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Recipe | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Recipe | null>(null);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.recipes
      .map((recipe) => ({
        recipe,
        cost: computeRecipe(recipe, data.ingredients),
      }))
      .filter(({ recipe, cost }) => {
        const matchQuery =
          q.length === 0 ||
          recipe.name.toLowerCase().includes(q) ||
          recipe.yieldUnit.toLowerCase().includes(q);
        const matchStatus =
          statusFilter === "Semua" || cost.status === statusFilter;
        return matchQuery && matchStatus;
      });
  }, [data.recipes, data.ingredients, query, statusFilter]);

  function openAdd() {
    setEditing(null);
    setEditorOpen(true);
  }

  function openEdit(recipe: Recipe) {
    setEditing(recipe);
    setEditorOpen(true);
  }

  function handleApplySuggested(recipe: Recipe) {
    const price = applySuggestedPrice(recipe.id);
    notify(
      `Harga jual ${recipe.name} diperbarui ke ${formatRupiah(price)}.`,
      "success",
    );
  }

  function confirmDelete() {
    if (!deleteTarget) return;
    deleteRecipe(deleteTarget.id);
    notify(`Resep ${deleteTarget.name} dihapus.`, "success");
    setDeleteTarget(null);
  }

  return (
    <div className="space-y-6">
      <SectionHeading
        kicker="Manajemen resep"
        title="Resep & kalkulator HPP"
        description="Satu resep mewakili satu kali adonan. Masukkan takaran pakai dalam satuan dasar agar biaya bahan, HPP per unit, dan saran harga jual dihitung otomatis."
        actions={
          <Button variant="primary" onClick={openAdd}>
            Tambah resep
          </Button>
        }
      />

      {/* Search & Status filter bar */}
      {data.recipes.length > 0 ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Cari nama resep…"
            className="field h-9 w-full sm:max-w-xs"
            aria-label="Cari resep"
          />
          <div className="-mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-0.5">
            {STATUS_FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setStatusFilter(item.id)}
                className={cn(
                  "h-8 cursor-pointer whitespace-nowrap rounded-full border px-3 text-[12px] font-medium transition-all duration-200 active:scale-[0.97]",
                  statusFilter === item.id
                    ? "border-accent bg-accent text-white shadow-lg shadow-accent/20"
                    : "border-white/60 bg-white/45 text-muted backdrop-blur-xl hover:border-white/90 hover:bg-white/65 hover:text-ink",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {rows.length === 0 ? (
        <EmptyState
          title={
            data.recipes.length === 0 ? "Belum ada resep" : "Resep tidak ditemukan"
          }
          description={
            data.recipes.length === 0
              ? "Tambahkan produk pertama Anda, lalu isi komposisi bahan dan biaya kemasannya."
              : "Tidak ada resep yang cocok dengan pencarian atau filter status saat ini."
          }
          action={
            data.recipes.length === 0 ? (
              <Button variant="primary" onClick={openAdd}>
                Tambah resep
              </Button>
            ) : (
              <Button
                variant="secondary"
                onClick={() => {
                  setQuery("");
                  setStatusFilter("Semua");
                }}
              >
                Tampilkan semua resep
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
                    Produk
                  </th>
                  <th className="w-[15%] px-3 py-2.5 text-right text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                    HPP / unit
                  </th>
                  <th className="w-[15%] px-3 py-2.5 text-right text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                    Harga jual / unit
                  </th>
                  <th className="w-[14%] px-3 py-2.5 text-right text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                    Margin &amp; saran
                  </th>
                  <th className="w-[11%] px-3 py-2.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                    Status
                  </th>
                  <th className="w-[15%] text-right px-3 py-2.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ recipe, cost }) => (
                  <tr
                    key={recipe.id}
                    className="border-b border-white/40 transition-colors duration-150 last:border-0 hover:bg-white/30"
                  >
                    <td className="px-3 py-3.5 align-top">
                      <p className="text-[13px] font-semibold leading-5 text-ink">
                        {recipe.name}
                      </p>
                      <p className="mt-0.5 text-[11.5px] leading-4 text-faint">
                        {recipe.yieldQty} {recipe.yieldUnit}
                        {recipe.yieldNote ? ` · ${recipe.yieldNote}` : ""}
                      </p>
                      <p className="tnum mt-1 text-[10.5px] text-faint">
                        {recipe.items.length} bahan · target{" "}
                        {formatPercent(recipe.targetMargin)}
                      </p>
                    </td>
                    <td className="px-3 py-3.5 text-right align-top">
                      <p className="tnum text-[13px] font-medium text-ink">
                        {formatRupiah(cost.hppPerUnit)}
                      </p>
                      <p className="tnum mt-0.5 text-[11px] text-faint">
                        {recipe.yieldQty > 1
                          ? `total ${formatRupiah(cost.hppBatch)}`
                          : `per ${recipe.yieldUnit}`}
                      </p>
                    </td>
                    <td className="px-3 py-3.5 text-right align-top">
                      <p className="tnum text-[13px] font-medium text-ink">
                        {formatRupiah(recipe.sellingPrice)}
                      </p>
                      <p className="tnum mt-0.5 text-[11px] text-faint">
                        laba {cost.profitPerUnit >= 0 ? "+" : "−"}
                        {formatRupiah(Math.abs(cost.profitPerUnit))}
                      </p>
                    </td>
                    <td className="px-3 py-3.5 text-right align-top">
                      <p className="tnum text-[13px] font-semibold text-ink">
                        {formatPercent(cost.margin)}
                      </p>
                      <p className="tnum mt-0.5 text-[11px] text-faint">
                        saran {formatRupiah(cost.suggestedPrice)}
                      </p>
                      {/* Inline margin bar */}
                      <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-line">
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
                    </td>
                    <td className="px-3 py-3.5 align-top">
                      <StatusBadge status={cost.status} />
                    </td>
                    <td className="px-3 py-3.5 align-top">
                      <div className="flex flex-wrap justify-end gap-1">
                        {cost.margin < recipe.targetMargin ? (
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => handleApplySuggested(recipe)}
                            aria-label={`Pakai saran harga untuk ${recipe.name}`}
                          >
                            Pakai saran
                          </Button>
                        ) : null}
                        <Button
                          variant="edit"
                          size="sm"
                          onClick={() => openEdit(recipe)}
                          aria-label={`Ubah resep ${recipe.name}`}
                        >
                          Ubah
                        </Button>
                        <Button
                          variant="dangerSolid"
                          size="sm"
                          onClick={() => setDeleteTarget(recipe)}
                          aria-label={`Hapus resep ${recipe.name}`}
                        >
                          Hapus
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="divide-y divide-white/40 md:hidden">
            {rows.map(({ recipe, cost }) => (
              <article key={recipe.id} className="px-4 py-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-[13.5px] font-semibold leading-5 text-ink">
                      {recipe.name}
                    </h3>
                    <p className="mt-0.5 text-[11.5px] leading-4 text-faint">
                      {recipe.yieldQty} {recipe.yieldUnit}
                      {recipe.yieldNote ? ` · ${recipe.yieldNote}` : ""}
                    </p>
                    <p className="tnum mt-1 text-[10.5px] text-faint">
                      {recipe.items.length} bahan · target{" "}
                      {formatPercent(recipe.targetMargin)}
                    </p>
                  </div>
                  <StatusBadge status={cost.status} />
                </div>

                {/* Margin bar */}
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-700",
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

                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-white/40 pt-3">
                  <div>
                    <dt className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-muted">
                      HPP / unit
                    </dt>
                    <dd className="tnum mt-0.5 text-[13px] font-medium text-ink">
                      {formatRupiah(cost.hppPerUnit)}
                    </dd>
                    <dd className="tnum mt-0.5 text-[10.5px] text-faint">
                      {recipe.yieldQty > 1
                        ? `total ${formatRupiah(cost.hppBatch)}`
                        : `per ${recipe.yieldUnit}`}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-muted">
                      Harga jual
                    </dt>
                    <dd className="tnum mt-0.5 text-[13px] font-medium text-ink">
                      {formatRupiah(recipe.sellingPrice)}
                    </dd>
                    <dd className="tnum mt-0.5 text-[10.5px] text-faint">
                      laba {cost.profitPerUnit >= 0 ? "+" : "−"}
                      {formatRupiah(Math.abs(cost.profitPerUnit))}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-muted">
                      Margin aktual
                    </dt>
                    <dd className="tnum mt-0.5 text-[13px] font-medium text-ink">
                      {formatPercent(cost.margin)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-muted">
                      Saran harga
                    </dt>
                    <dd className="tnum mt-0.5 text-[13px] font-medium text-ink">
                      {formatRupiah(cost.suggestedPrice)}
                    </dd>
                  </div>
                </dl>

                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    variant="edit"
                    size="sm"
                    className="flex-1"
                    onClick={() => openEdit(recipe)}
                    aria-label={`Ubah resep ${recipe.name}`}
                  >
                    Ubah resep
                  </Button>
                  {cost.margin < recipe.targetMargin ? (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => handleApplySuggested(recipe)}
                      aria-label={`Pakai saran harga untuk ${recipe.name}`}
                    >
                      Pakai saran
                    </Button>
                  ) : null}
                  <Button
                    variant="dangerSolid"
                    size="sm"
                    onClick={() => setDeleteTarget(recipe)}
                    aria-label={`Hapus resep ${recipe.name}`}
                  >
                    Hapus
                  </Button>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {editorOpen ? (
        <RecipeEditor
          key={editing?.id ?? "new"}
          recipe={editing}
          onClose={() => {
            setEditorOpen(false);
            setEditing(null);
          }}
        />
      ) : null}

      <Modal
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title="Hapus resep?"
        description={
          deleteTarget
            ? `${deleteTarget.name} akan dihapus dari daftar produk.`
            : undefined
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
              Batal
            </Button>
            <Button variant="danger" onClick={confirmDelete}>
              Hapus resep
            </Button>
          </>
        }
      >
        <p className="text-[13px] leading-5 text-muted">
          Master bahan baku tidak ikut terhapus. Resep yang sudah dihapus tidak
          dapat dikembalikan kecuali dengan membuat ulang atau mereset data contoh.
        </p>
      </Modal>
    </div>
  );
}

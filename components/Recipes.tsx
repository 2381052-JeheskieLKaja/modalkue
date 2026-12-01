"use client";

import { useState } from "react";
import { computeRecipe } from "@/lib/calc";
import { formatPercent, formatRupiah } from "@/lib/format";
import { useApp } from "@/lib/store";
import type { Recipe } from "@/lib/types";
import { RecipeEditor } from "./RecipeEditor";
import {
  Button,
  EmptyState,
  Modal,
  SectionHeading,
  StatusBadge,
  cn,
} from "./ui";

export function Recipes() {
  const { data, deleteRecipe, notify } = useApp();
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Recipe | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Recipe | null>(null);

  const rows = data.recipes.map((recipe) => ({
    recipe,
    cost: computeRecipe(recipe, data.ingredients),
  }));

  function openAdd() {
    setEditing(null);
    setEditorOpen(true);
  }

  function openEdit(recipe: Recipe) {
    setEditing(recipe);
    setEditorOpen(true);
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
        description="Satu resep mewakili satu kali adonan. Masukkan takaran pakai dalam satuan dasar agar biaya bahan dihitung otomatis dari harga pasar terbaru."
        actions={
          <Button variant="primary" onClick={openAdd}>
            Tambah resep
          </Button>
        }
      />

      {rows.length === 0 ? (
        <EmptyState
          title="Belum ada resep"
          description="Tambahkan produk pertama Anda, lalu isi komposisi bahan dan biaya kemasannya."
          action={
            <Button variant="primary" onClick={openAdd}>
              Tambah resep
            </Button>
          }
        />
      ) : (
        <div className="glass overflow-hidden rounded-3xl">
          {/* Desktop table */}
          <div className="hidden md:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-white/50 bg-white/35">
                  <th className="w-[31%] px-3 py-2.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">Produk</th>
                  <th className="w-[16%] px-3 py-2.5 text-right text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">HPP / unit</th>
                  <th className="w-[15%] px-3 py-2.5 text-right text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">Harga jual / unit</th>
                  <th className="w-[13%] px-3 py-2.5 text-right text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">Margin</th>
                  <th className="w-[13%] px-3 py-2.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">Status</th>
                  <th className="w-[12%] px-3 py-2.5 text-right text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ recipe, cost }) => (
                  <tr
                    key={recipe.id}
                    className="border-b border-white/40 last:border-0 transition-colors duration-150 hover:bg-white/30"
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
                        {recipe.items.length} bahan · target {formatPercent(recipe.targetMargin)}
                      </p>
                    </td>
                    <td className="px-3 py-3.5 text-right align-top">
                      <p className="tnum text-[13px] font-medium text-ink">
                        {formatRupiah(cost.hppPerUnit)}
                      </p>
                      <p className="tnum mt-0.5 text-[11px] text-faint">
                        {recipe.yieldQty > 1 ? `total ${formatRupiah(cost.hppBatch)}` : `per ${recipe.yieldUnit}`}
                      </p>
                    </td>
                    <td className="px-3 py-3.5 text-right align-top">
                      <p className="tnum text-[13px] font-medium text-ink">
                        {formatRupiah(recipe.sellingPrice)}
                      </p>
                      <p className="tnum mt-0.5 text-[11px] text-faint">
                        per {recipe.yieldUnit}
                        {recipe.yieldQty > 1 ? ` · total ${formatRupiah(cost.revenueBatch)}` : ""}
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
                            cost.status === "AMAN" ? "bg-accent" : cost.status === "MENIPIS" ? "bg-warn" : "bg-danger",
                          )}
                          style={{ width: `${Math.min(100, Math.max(0, cost.margin))}%` }}
                        />
                      </div>
                    </td>
                    <td className="px-3 py-3.5 align-top">
                      <StatusBadge status={cost.status} />
                    </td>
                    <td className="px-3 py-3.5">
                      <div className="flex justify-end gap-1">
                        <Button variant="edit" size="sm" onClick={() => openEdit(recipe)}>Ubah</Button>
                        <Button variant="dangerSolid" size="sm" onClick={() => setDeleteTarget(recipe)}>Hapus</Button>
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
                      {recipe.items.length} bahan · target {formatPercent(recipe.targetMargin)}
                    </p>
                  </div>
                  <StatusBadge status={cost.status} />
                </div>

                {/* Margin bar */}
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-700",
                      cost.status === "AMAN" ? "bg-accent" : cost.status === "MENIPIS" ? "bg-warn" : "bg-danger",
                    )}
                    style={{ width: `${Math.min(100, Math.max(0, cost.margin))}%` }}
                  />
                </div>

                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-white/40 pt-3">
                  <div>
                    <dt className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-muted">HPP / unit</dt>
                    <dd className="tnum mt-0.5 text-[13px] font-medium text-ink">{formatRupiah(cost.hppPerUnit)}</dd>
                    <dd className="tnum mt-0.5 text-[10.5px] text-faint">
                      {recipe.yieldQty > 1 ? `total ${formatRupiah(cost.hppBatch)}` : `per ${recipe.yieldUnit}`}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-muted">Harga jual</dt>
                    <dd className="tnum mt-0.5 text-[13px] font-medium text-ink">{formatRupiah(recipe.sellingPrice)}</dd>
                    <dd className="tnum mt-0.5 text-[10.5px] text-faint">
                      per {recipe.yieldUnit}
                      {recipe.yieldQty > 1 ? ` · total ${formatRupiah(cost.revenueBatch)}` : ""}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-muted">Margin aktual</dt>
                    <dd className="tnum mt-0.5 text-[13px] font-medium text-ink">{formatPercent(cost.margin)}</dd>
                  </div>
                  <div>
                    <dt className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-muted">Saran harga</dt>
                    <dd className="tnum mt-0.5 text-[13px] font-medium text-ink">{formatRupiah(cost.suggestedPrice)}</dd>
                  </div>
                </dl>

                <div className="mt-3 flex gap-2">
                  <Button variant="edit" size="sm" className="flex-1" onClick={() => openEdit(recipe)}>
                    Ubah resep
                  </Button>
                  <Button variant="dangerSolid" size="sm" onClick={() => setDeleteTarget(recipe)}>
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
        description={deleteTarget ? `${deleteTarget.name} akan dihapus dari daftar produk.` : undefined}
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>Batal</Button>
            <Button variant="danger" onClick={confirmDelete}>Hapus resep</Button>
          </>
        }
      >
        <p className="text-[13px] leading-5 text-muted">
          Master bahan baku tidak ikut terhapus. Data resep yang dihapus tidak
          dapat dikembalikan kecuali dengan memuat ulang data contoh.
        </p>
      </Modal>
    </div>
  );
}

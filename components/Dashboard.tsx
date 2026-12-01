"use client";

import { computeRecipe } from "@/lib/calc";
import {
  formatPercent,
  formatRupiah,
  formatTime,
} from "@/lib/format";
import { useApp } from "@/lib/store";
import type { MarginStatus, Recipe, RecipeCost } from "@/lib/types";
import {
  Button,
  EmptyState,
  SectionHeading,
  StatusBadge,
  cn,
} from "./ui";
import { ReportMenu } from "./ReportMenu";

const severity: Record<MarginStatus, number> = {
  KRITIS: 0,
  MENIPIS: 1,
  AMAN: 2,
};

export function Dashboard({
  onOpenSimulation,
  onOpenRecipes,
}: {
  onOpenSimulation: () => void;
  onOpenRecipes: () => void;
}) {
  const { data, applySuggestedPrice, notify } = useApp();

  const rows = data.recipes
    .map((recipe) => ({
      recipe,
      cost: computeRecipe(recipe, data.ingredients),
    }))
    .sort((a, b) => {
      const byStatus = severity[a.cost.status] - severity[b.cost.status];
      if (byStatus !== 0) return byStatus;
      return a.cost.margin - b.cost.margin;
    });

  const averageMargin =
    rows.length > 0
      ? rows.reduce((total, row) => total + row.cost.margin, 0) / rows.length
      : 0;
  const needAdjust = rows.filter(
    (row) => row.cost.margin < row.recipe.targetMargin,
  ).length;

  function handleApply(recipe: Recipe) {
    const price = applySuggestedPrice(recipe.id);
    notify(
      `Harga jual ${recipe.name} menjadi ${formatRupiah(price)}.`,
      "success",
    );
  }

  return (
    <div className="space-y-6">
      <SectionHeading
        kicker="Ringkasan usaha"
        title="Kesehatan margin produk"
        description="HPP dihitung ulang otomatis dari harga bahan terbaru. Perbarui harga pasar di Master Bahan, lalu sesuaikan harga jual yang tertinggal."
        actions={
          <>
            <ReportMenu />
            <Button variant="secondary" onClick={onOpenRecipes}>
              Kelola resep
            </Button>
            <Button variant="primary" onClick={onOpenSimulation}>
              Simulasi kenaikan harga
            </Button>
          </>
        }
      />

      {/* Metric cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Metric
          label="Total resep aktif"
          value={String(rows.length).padStart(2, "0")}
          detail={rows.length === 1 ? "1 produk terdaftar" : `${rows.length} produk terdaftar`}
        />
        <Metric
          label="Rata-rata margin"
          value={formatPercent(averageMargin)}
          detail="Margin aktual seluruh resep"
          tone={averageMargin >= 30 ? "default" : averageMargin >= 15 ? "warn" : "danger"}
        />
        <Metric
          label="Perlu penyesuaian"
          value={String(needAdjust).padStart(2, "0")}
          detail={needAdjust === 0 ? "Semua resep di atas target" : "Margin aktual di bawah target"}
          tone={needAdjust > 0 ? "warn" : "accent"}
        />
      </div>

      {/* Warning banner */}
      {needAdjust > 0 ? (
        <div className="animate-slide-up rounded-3xl border border-warn/30 bg-warn-soft/70 px-4 py-3.5 backdrop-blur-xl sm:flex sm:items-center sm:justify-between sm:gap-4">
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#7c3a06]/70">
              Perhatian
            </p>
            <p className="mt-1 text-[13px] leading-5 text-[#7c3a06]">
              <span className="font-semibold">{needAdjust} resep</span> berada di
              bawah target margin. Harga bahan berubah atau harga jual belum
              disesuaikan.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenSimulation}
            className="mt-3 cursor-pointer self-start whitespace-nowrap rounded-full border border-warn/20 bg-white/45 px-3 py-1.5 text-[12px] font-semibold text-[#7c3a06] backdrop-blur-xl transition-colors hover:bg-white/65 sm:mt-0 sm:self-auto"
          >
            Lihat dampak
          </button>
        </div>
      ) : null}

      {rows.length === 0 ? (
        <EmptyState
          title="Belum ada resep"
          description="Tambahkan resep pertama untuk mulai menghitung HPP dan margin."
          action={
            <Button variant="primary" onClick={onOpenRecipes}>
              Tambah resep
            </Button>
          }
        />
      ) : (
        <>
          <div className="glass overflow-hidden rounded-3xl">
            {/* Desktop table */}
            <div className="hidden md:block">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-white/50 bg-white/35">
                    <Th className="w-[27%]">Nama kue</Th>
                    <Th className="w-[21%]">HPP / unit</Th>
                    <Th className="w-[15%] text-right">Harga jual / unit</Th>
                    <Th className="w-[14%] text-right">Margin aktual</Th>
                    <Th className="w-[12%]">Status</Th>
                    <Th className="w-[11%] text-right">Aksi</Th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ recipe, cost }, i) => (
                    <tr
                      key={recipe.id}
                      className="border-b border-white/40 transition-colors duration-150 last:border-0 hover:bg-white/30"
                      style={{ animationDelay: `${i * 30}ms` }}
                    >
                      <td className="px-3 py-3.5 align-top">
                        <p className="text-[13px] font-semibold leading-5 text-ink">
                          {recipe.name}
                        </p>
                        <p className="mt-0.5 text-[11.5px] leading-4 text-faint">
                          {recipe.yieldQty} {recipe.yieldUnit}
                          {recipe.yieldNote ? ` · ${recipe.yieldNote}` : ""}
                        </p>
                      </td>
                      <td className="px-3 py-3.5 align-top">
                        <HppCell recipe={recipe} cost={cost} />
                      </td>
                      <td className="px-3 py-3.5 text-right align-top">
                        <p className="tnum text-[13px] font-medium text-ink">
                          {formatRupiah(recipe.sellingPrice)}
                        </p>
                        <p className="tnum mt-0.5 text-[11px] text-faint">
                          per {recipe.yieldUnit}
                          {recipe.yieldQty > 1
                            ? ` · total ${formatRupiah(cost.revenueBatch)}`
                            : ""}
                        </p>
                      </td>
                      <td className="px-3 py-3.5 text-right align-top">
                        <p className="tnum text-[13px] font-semibold text-ink">
                          {formatPercent(cost.margin)}
                        </p>
                        <p className="tnum mt-0.5 text-[11px] text-faint">
                          target {formatPercent(recipe.targetMargin)}
                        </p>
                        {/* Inline margin bar */}
                        <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-ink/10">
                          <div
                            className={cn(
                              "h-full rounded-full transition-all duration-500",
                              cost.status === "AMAN"
                                ? "bg-accent"
                                : cost.status === "MENIPIS"
                                  ? "bg-warn"
                                  : "bg-danger",
                            )}
                            style={{ width: `${Math.min(100, Math.max(0, cost.margin))}%` }}
                          />
                        </div>
                      </td>
                      <td className="px-3 py-3.5 align-top">
                        <StatusBadge status={cost.status} />
                      </td>
                      <td className="px-3 py-3.5 text-right align-top">
                        <PriceAction
                          recipe={recipe}
                          cost={cost}
                          onApply={() => handleApply(recipe)}
                        />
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
                    </div>
                    <StatusBadge status={cost.status} />
                  </div>

                  {/* Margin bar */}
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-ink/10">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-700",
                        cost.status === "AMAN" ? "bg-accent" : cost.status === "MENIPIS" ? "bg-warn" : "bg-danger",
                      )}
                      style={{ width: `${Math.min(100, Math.max(0, cost.margin))}%` }}
                    />
                  </div>

                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-white/40 pt-3">
                    <MobileStat
                      label="HPP terbaru"
                      value={formatRupiah(cost.hppPerUnit)}
                      sub={
                        recipe.prevHpp !== null &&
                        Math.round(recipe.prevHpp) !== Math.round(cost.hppPerUnit)
                          ? `sebelumnya ${formatRupiah(recipe.prevHpp)}`
                          : recipe.yieldQty > 1
                            ? `total adonan ${formatRupiah(cost.hppBatch)}`
                            : `per ${recipe.yieldUnit}`
                      }
                    />
                    <MobileStat
                      label="Harga jual"
                      value={formatRupiah(recipe.sellingPrice)}
                      sub={`per ${recipe.yieldUnit}${recipe.yieldQty > 1 ? ` · total ${formatRupiah(cost.revenueBatch)}` : ""}`}
                    />
                    <MobileStat
                      label="Margin aktual"
                      value={formatPercent(cost.margin)}
                      sub={`target ${formatPercent(recipe.targetMargin)}`}
                    />
                    <MobileStat
                      label="Saran harga"
                      value={formatRupiah(cost.suggestedPrice)}
                      sub={`per ${recipe.yieldUnit}`}
                    />
                  </dl>

                  {cost.margin < recipe.targetMargin ? (
                    <Button
                      variant="primary"
                      size="sm"
                      className="mt-3 w-full"
                      onClick={() => handleApply(recipe)}
                    >
                      Terapkan harga saran{" "}
                      <span className="tnum">{formatRupiah(cost.suggestedPrice)}</span>
                    </Button>
                  ) : (
                    <p className="mt-3 text-[11.5px] text-faint">
                      Harga jual sudah memenuhi target margin.
                    </p>
                  )}
                </article>
              ))}
            </div>
          </div>

          <p className="text-[11.5px] leading-5 text-faint">
            Status:{" "}
            <span className="font-medium text-accent">Aman</span> margin ≥ target ·{" "}
            <span className="font-medium text-warn">Menipis</span> di bawah target tetapi masih positif ·{" "}
            <span className="font-medium text-danger">Kritis</span> HPP melebihi harga jual.
          </p>
        </>
      )}
    </div>
  );
}

function Metric({
  label,
  value,
  detail,
  tone = "default",
}: {
  label: string;
  value: string;
  detail: string;
  tone?: "default" | "accent" | "warn" | "danger";
}) {
  const valueClass =
    tone === "danger"
      ? "text-danger"
      : tone === "warn"
        ? "text-warn"
        : tone === "accent"
          ? "text-accent"
          : "text-ink";
  return (
    <div className="glass rounded-3xl px-5 py-5">
      <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-muted">
        {label}
      </p>
      <p className={`tnum mt-2 text-[34px] font-semibold leading-none tracking-[-0.03em] ${valueClass}`}>
        {value}
      </p>
      <p className="mt-2 text-[11.5px] leading-4 text-faint">{detail}</p>
    </div>
  );
}

function Th({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <th className={`px-3 py-2.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted ${className ?? ""}`}>
      {children}
    </th>
  );
}

function HppCell({ recipe, cost }: { recipe: Recipe; cost: RecipeCost }) {
  const changed =
    recipe.prevHpp !== null &&
    Math.round(recipe.prevHpp) !== Math.round(cost.hppPerUnit);

  if (!changed) {
    return (
      <div>
        <p className="tnum text-[13px] font-medium text-ink">
          {formatRupiah(cost.hppPerUnit)}
        </p>
        <p className="mt-0.5 text-[11px] text-faint">
          {recipe.prevHpp === null
            ? `per ${recipe.yieldUnit}`
            : `Diperbarui ${formatTime(recipe.updatedAt)}`}
        </p>
      </div>
    );
  }

  const increased = cost.hppPerUnit > (recipe.prevHpp ?? 0);
  return (
    <div>
      <p className="tnum text-[11px] text-faint">
        Sebelum {formatRupiah(recipe.prevHpp ?? 0)}
      </p>
      <p className={cn("tnum text-[13px] font-semibold", increased ? "text-danger" : "text-accent")}>
        Sesudah {formatRupiah(cost.hppPerUnit)}
      </p>
      <p className="mt-0.5 text-[11px] text-faint">
        per {recipe.yieldUnit} · {formatTime(recipe.updatedAt)}
      </p>
    </div>
  );
}

function PriceAction({
  recipe,
  cost,
  onApply,
}: {
  recipe: Recipe;
  cost: RecipeCost;
  onApply: () => void;
}) {
  if (cost.margin >= recipe.targetMargin) {
    return (
      <p className="text-[11px] leading-4 text-faint">
        Sesuai target
        <br />
        <span className="tnum">saran {formatRupiah(cost.suggestedPrice)}</span>
      </p>
    );
  }

  return (
    <div className="flex flex-col items-end gap-1.5">
      <Button
        variant="primary"
        size="sm"
        className="whitespace-nowrap"
        onClick={onApply}
      >
        Terapkan saran
      </Button>
      <span className="tnum text-[11px] text-faint">
        {formatRupiah(cost.suggestedPrice)}
      </span>
    </div>
  );
}

function MobileStat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div>
      <dt className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-muted">
        {label}
      </dt>
      <dd className="tnum mt-0.5 text-[13px] font-medium text-ink">{value}</dd>
      {sub ? <dd className="tnum mt-0.5 text-[10.5px] text-faint">{sub}</dd> : null}
    </div>
  );
}

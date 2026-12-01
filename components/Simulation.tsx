"use client";

import { useMemo, useState } from "react";
import { baseUnitOf, computeRecipe, pricePerBaseOf } from "@/lib/calc";
import {
  formatPercent,
  formatRupiah,
  formatRupiahPrecise,
} from "@/lib/format";
import { useApp } from "@/lib/store";
import type { Ingredient, MarginStatus } from "@/lib/types";
import {
  Button,
  EmptyState,
  HelpTip,
  SectionHeading,
  StatusBadge,
  cn,
} from "./ui";

const severity: Record<MarginStatus, number> = {
  KRITIS: 0,
  MENIPIS: 1,
  AMAN: 2,
};

export function Simulation() {
  const { data, applyPriceIncreases, notify } = useApp();
  const [increases, setIncreases] = useState<Record<string, number>>({});

  const orderedIngredients = useMemo(() => {
    const usage = new Map<string, number>();
    for (const ingredient of data.ingredients) {
      usage.set(
        ingredient.id,
        data.recipes.filter((recipe) =>
          recipe.items.some((item) => item.ingredientId === ingredient.id),
        ).length,
      );
    }
    return [...data.ingredients].sort((a, b) => {
      const byUsage = (usage.get(b.id) ?? 0) - (usage.get(a.id) ?? 0);
      if (byUsage !== 0) return byUsage;
      return a.name.localeCompare(b.name, "id");
    });
  }, [data.ingredients, data.recipes]);

  const overrides = useMemo(() => {
    const map: Record<string, number> = {};
    for (const ingredient of data.ingredients) {
      const percent = increases[ingredient.id] ?? 0;
      if (percent > 0) {
        map[ingredient.id] = pricePerBaseOf(ingredient) * (1 + percent / 100);
      }
    }
    return map;
  }, [data.ingredients, increases]);

  const rows = useMemo(
    () =>
      data.recipes
        .map((recipe) => {
          const before = computeRecipe(recipe, data.ingredients);
          const after = computeRecipe(recipe, data.ingredients, overrides);
          return { recipe, before, after };
        })
        .sort((a, b) => {
          const byStatus = severity[a.after.status] - severity[b.after.status];
          if (byStatus !== 0) return byStatus;
          const deltaA = a.after.hppPerUnit - a.before.hppPerUnit;
          const deltaB = b.after.hppPerUnit - b.before.hppPerUnit;
          return deltaB - deltaA;
        }),
    [data.recipes, data.ingredients, overrides],
  );

  const activeIngredients = orderedIngredients.filter(
    (ingredient) => (increases[ingredient.id] ?? 0) > 0,
  );
  const affectedRecipes = rows.filter(
    (row) => row.after.hppPerUnit - row.before.hppPerUnit > 0.5,
  );
  const validBaseHppRecipes = affectedRecipes.filter(
    (row) => row.before.hppPerUnit > 0,
  );
  const averageHppIncrease =
    validBaseHppRecipes.length > 0
      ? validBaseHppRecipes.reduce(
          (total, row) =>
            total +
            ((row.after.hppPerUnit - row.before.hppPerUnit) /
              row.before.hppPerUnit) *
              100,
          0,
        ) / validBaseHppRecipes.length
      : 0;

  function setPercent(id: string, value: number) {
    const safe = Number.isFinite(value) ? value : 0;
    const clamped = Math.max(0, Math.min(100, Math.round(safe)));
    setIncreases((current) => ({ ...current, [id]: clamped }));
  }

  function applyPreset() {
    const next: Record<string, number> = {};
    for (const ingredient of data.ingredients) {
      const name = ingredient.name.toLowerCase();
      if (name.includes("telur")) next[ingredient.id] = 20;
      else if (name.includes("mentega") || name.includes("butter")) {
        next[ingredient.id] = 15;
      }
    }

    if (Object.keys(next).length === 0) {
      const fallback = orderedIngredients.slice(0, 2);
      if (fallback.length === 0) {
        notify("Belum ada bahan untuk disimulasikan.", "warning");
        return;
      }
      for (const ing of fallback) {
        next[ing.id] = 15;
      }
      setIncreases(next);
      notify(
        `Simulasi +15% diterapkan pada ${fallback.map((i) => i.name).join(" & ")}.`,
        "default",
      );
      return;
    }

    setIncreases(next);
  }

  function reset() {
    setIncreases({});
  }

  function apply() {
    const result = applyPriceIncreases(increases);
    if (result.changedIngredients === 0) return;
    notify(
      `Harga ${result.changedIngredients} bahan diperbarui permanen. ${result.affected} resep terdampak.`,
      "warning",
    );
    setIncreases({});
  }

  return (
    <div className="space-y-6">
      <SectionHeading
        kicker="Mode simulasi"
        title="Bagaimana jika harga naik?"
        description="Geser persentase kenaikan harga bahan untuk melihat dampaknya terhadap HPP, laba, dan status margin setiap kue. Data asli tidak berubah sampai Anda menekan Terapkan ke master."
        actions={
          <>
            <Button
              variant="ghost"
              onClick={reset}
              disabled={activeIngredients.length === 0}
            >
              Reset slider
            </Button>
            <Button variant="secondary" onClick={applyPreset}>
              Preset telur +20%, mentega +15%
            </Button>
            <Button
              variant="primary"
              onClick={apply}
              disabled={activeIngredients.length === 0}
            >
              Terapkan ke master
            </Button>
          </>
        }
      />

      {/* Ingredient sliders */}
      {data.ingredients.length === 0 ? (
        <EmptyState
          title="Belum ada bahan di master"
          description="Tambahkan bahan baku terlebih dahulu di tab Bahan Baku, lalu kembali ke simulasi ini."
        />
      ) : (
        <div className="glass overflow-hidden rounded-3xl">
          {/* Stats bar */}
          <div className="flex flex-col gap-2 border-b border-white/50 bg-white/35 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                <span>Atur kenaikan harga pasar</span>
                <HelpTip
                  label="Cara menggunakan simulasi"
                  text="Misal harga telur naik 20% menjelang hari raya. Geser slider ke 20% untuk melihat apakah harga jual Anda masih aman atau perlu dinaikkan."
                />
              </p>
              <p className="mt-0.5 text-[11.5px] text-faint">
                Persentase dihitung dari harga beli kemasan saat ini.
              </p>
            </div>
            <div className="tnum flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-muted">
              <span>
                <span className="font-semibold text-ink">
                  {activeIngredients.length}
                </span>{" "}
                bahan disesuaikan
              </span>
              <span>
                <span className="font-semibold text-ink">
                  {affectedRecipes.length}
                </span>{" "}
                resep terdampak
              </span>
              {averageHppIncrease > 0 ? (
                <span>
                  rata-rata HPP{" "}
                  <span className="font-semibold text-danger">
                    +{formatPercent(averageHppIncrease)}
                  </span>
                </span>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2">
            {orderedIngredients.map((ingredient, idx) => {
              const percent = increases[ingredient.id] ?? 0;
              return (
                <div
                  key={ingredient.id}
                  className={cn(
                    "border-b border-white/40",
                    idx % 2 === 0 ? "sm:border-r" : "",
                  )}
                >
                  <IngredientSlider
                    ingredient={ingredient}
                    percent={percent}
                    onChange={(value) => setPercent(ingredient.id, value)}
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Impact table */}
      {rows.length === 0 ? (
        <EmptyState
          title="Belum ada resep untuk disimulasikan"
          description="Tambahkan resep terlebih dahulu, lalu kembali ke panel simulasi ini."
        />
      ) : (
        <div className="glass overflow-hidden rounded-3xl">
          {/* Desktop table */}
          <div className="hidden md:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-white/50 bg-white/35">
                  <th className="w-[25%] px-3 py-2.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                    Produk
                  </th>
                  <th className="w-[13%] px-3 py-2.5 text-right text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                    HPP sebelum
                  </th>
                  <th className="w-[15%] px-3 py-2.5 text-right text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                    HPP sesudah
                  </th>
                  <th className="w-[13%] px-3 py-2.5 text-right text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                    Laba sebelum
                  </th>
                  <th className="w-[15%] px-3 py-2.5 text-right text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                    Laba sesudah
                  </th>
                  <th className="w-[10%] px-3 py-2.5 text-right text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                    Margin
                  </th>
                  <th className="w-[9%] px-3 py-2.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ recipe, before, after }) => {
                  const hppDelta = after.hppPerUnit - before.hppPerUnit;
                  const profitDelta = after.profitPerUnit - before.profitPerUnit;
                  const isAffected = hppDelta > 0.5;
                  return (
                    <tr
                      key={recipe.id}
                      className={cn(
                        "border-b border-white/40 transition-colors duration-150 last:border-0",
                        isAffected
                          ? "bg-danger-soft/20 hover:bg-danger-soft/35"
                          : "hover:bg-white/30",
                      )}
                    >
                      <td className="px-3 py-3.5 align-top">
                        <p className="text-[13px] font-semibold leading-5 text-ink">
                          {recipe.name}
                        </p>
                        <p className="tnum mt-0.5 text-[11px] text-faint">
                          {recipe.yieldQty} {recipe.yieldUnit}
                          {recipe.yieldNote ? ` · ${recipe.yieldNote}` : ""}
                        </p>
                      </td>
                      <td className="tnum px-3 py-3.5 text-right text-[12.5px] text-muted">
                        {formatRupiah(before.hppPerUnit)}
                      </td>
                      <td className="px-3 py-3.5 text-right">
                        <p className="tnum text-[13px] font-semibold text-ink">
                          {formatRupiah(after.hppPerUnit)}
                        </p>
                        <p
                          className={cn(
                            "tnum mt-0.5 text-[11px]",
                            hppDelta > 0.5
                              ? "font-medium text-danger"
                              : "text-faint",
                          )}
                        >
                          {hppDelta > 0.5
                            ? `+${formatRupiah(hppDelta)}`
                            : "tidak berubah"}
                        </p>
                      </td>
                      <td className="tnum px-3 py-3.5 text-right text-[12.5px] text-muted">
                        {formatRupiah(before.profitPerUnit)}
                      </td>
                      <td className="px-3 py-3.5 text-right">
                        <p
                          className={cn(
                            "tnum text-[13px] font-semibold",
                            after.profitPerUnit < 0 ? "text-danger" : "text-ink",
                          )}
                        >
                          {formatRupiah(after.profitPerUnit)}
                        </p>
                        <p
                          className={cn(
                            "tnum mt-0.5 text-[11px]",
                            profitDelta < -0.5
                              ? "font-medium text-danger"
                              : "text-faint",
                          )}
                        >
                          {Math.abs(profitDelta) < 0.5
                            ? "tidak berubah"
                            : `${profitDelta < 0 ? "−" : "+"}${formatRupiah(Math.abs(profitDelta))}`}
                        </p>
                      </td>
                      <td className="px-3 py-3.5 text-right align-top">
                        <p className="tnum text-[13px] font-semibold text-ink">
                          {formatPercent(after.margin)}
                        </p>
                        <p className="tnum mt-0.5 text-[11px] text-faint">
                          target {formatPercent(recipe.targetMargin)}
                        </p>
                      </td>
                      <td className="px-3 py-3.5 align-top">
                        <StatusBadge status={after.status} />
                        {before.status !== after.status ? (
                          <p className="mt-1 text-[10px] leading-3 text-faint">
                            dari {before.status.toLowerCase()}
                          </p>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="divide-y divide-white/40 md:hidden">
            {rows.map(({ recipe, before, after }) => {
              const hppDelta = after.hppPerUnit - before.hppPerUnit;
              const profitDelta = after.profitPerUnit - before.profitPerUnit;
              return (
                <article key={recipe.id} className="px-4 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-[13.5px] font-semibold leading-5 text-ink">
                        {recipe.name}
                      </h3>
                      <p className="tnum mt-0.5 text-[11px] text-faint">
                        {recipe.yieldQty} {recipe.yieldUnit}
                      </p>
                    </div>
                    <StatusBadge status={after.status} />
                  </div>

                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-white/40 pt-3">
                    <div>
                      <dt className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-muted">
                        HPP sesudah
                      </dt>
                      <dd className="tnum mt-0.5 text-[13px] font-medium text-ink">
                        {formatRupiah(after.hppPerUnit)}
                      </dd>
                      <dd
                        className={cn(
                          "tnum mt-0.5 text-[10.5px]",
                          hppDelta > 0.5 ? "text-danger" : "text-faint",
                        )}
                      >
                        {hppDelta > 0.5
                          ? `+${formatRupiah(hppDelta)} dari ${formatRupiah(before.hppPerUnit)}`
                          : "tidak berubah"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-muted">
                        Laba sesudah
                      </dt>
                      <dd
                        className={cn(
                          "tnum mt-0.5 text-[13px] font-medium",
                          after.profitPerUnit < 0 ? "text-danger" : "text-ink",
                        )}
                      >
                        {formatRupiah(after.profitPerUnit)}
                      </dd>
                      <dd
                        className={cn(
                          "tnum mt-0.5 text-[10.5px]",
                          profitDelta < -0.5 ? "text-danger" : "text-faint",
                        )}
                      >
                        {Math.abs(profitDelta) < 0.5
                          ? "tidak berubah"
                          : `${profitDelta < 0 ? "−" : "+"}${formatRupiah(Math.abs(profitDelta))} dari ${formatRupiah(before.profitPerUnit)}`}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-muted">
                        Margin sesudah
                      </dt>
                      <dd className="tnum mt-0.5 text-[13px] font-medium text-ink">
                        {formatPercent(after.margin)}
                      </dd>
                      <dd className="tnum mt-0.5 text-[10.5px] text-faint">
                        target {formatPercent(recipe.targetMargin)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-muted">
                        Status
                      </dt>
                      <dd className="mt-1">
                        <StatusBadge status={after.status} />
                        {before.status !== after.status ? (
                          <span className="ml-1.5 text-[10px] text-faint">
                            dari {before.status.toLowerCase()}
                          </span>
                        ) : null}
                      </dd>
                    </div>
                  </dl>
                </article>
              );
            })}
          </div>
        </div>
      )}

      <p className="text-[11.5px] leading-5 text-faint">
        Tekan <span className="font-semibold text-ink">Terapkan ke master</span>{" "}
        untuk menyimpan kenaikan harga bahan secara permanen dan memicu
        pembaruan berantai ke seluruh resep. Setelah diterapkan, slider
        dikembalikan ke 0%.
      </p>
    </div>
  );
}

function IngredientSlider({
  ingredient,
  percent,
  onChange,
}: {
  ingredient: Ingredient;
  percent: number;
  onChange: (value: number) => void;
}) {
  const baseUnit = baseUnitOf(ingredient.purchaseUnit);
  const current = pricePerBaseOf(ingredient);
  const next = current * (1 + percent / 100);
  const id = `sim_${ingredient.id}`;

  return (
    <div className="px-4 py-3.5">
      <div className="flex items-start justify-between gap-3">
        <label htmlFor={id} className="min-w-0 cursor-pointer">
          <span className="block truncate text-[12.5px] font-medium text-ink">
            {ingredient.name}
          </span>
          <span className="tnum mt-0.5 block text-[10.5px] text-faint">
            {formatRupiahPrecise(current)} / {baseUnit}
            {percent > 0 ? (
              <>
                {" "}
                menjadi{" "}
                <span className="font-semibold text-danger">
                  {formatRupiahPrecise(next)}
                </span>
              </>
            ) : null}
          </span>
        </label>
        <div className="flex shrink-0 items-center gap-1.5">
          <input
            type="number"
            min="0"
            max="100"
            step="1"
            value={percent === 0 ? "" : percent}
            placeholder="0"
            onChange={(event) => onChange(Number(event.target.value) || 0)}
            className="field tnum h-8 w-14 px-2 text-right text-[12px]"
            aria-label={`Kenaikan harga ${ingredient.name} dalam persen`}
          />
          <span className="text-[11px] text-muted">%</span>
        </div>
      </div>
      <input
        id={id}
        type="range"
        min="0"
        max="100"
        step="1"
        value={percent}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-2.5 h-1.5 w-full cursor-pointer"
      />
      {percent > 0 && (
        <div className="mt-1 flex items-center justify-between">
          <span className="text-[10px] text-faint">
            +{percent}% dari harga saat ini
          </span>
          <span
            className={cn(
              "tnum text-[10px] font-semibold",
              percent <= 15 ? "text-warn" : "text-danger",
            )}
          >
            +{formatRupiahPrecise(next - current)} / {baseUnit}
          </span>
        </div>
      )}
    </div>
  );
}

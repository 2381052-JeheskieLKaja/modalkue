import {
  baseUnitOf,
  computeRecipe,
  pricePerBaseOf,
  recipesUsingIngredient,
} from "./calc";
import {
  formatNumber,
  formatPercent,
  formatRupiah,
  formatRupiahPrecise,
  formatTime,
} from "./format";
import type { AppData, MarginStatus } from "./types";

const STATUS_LABEL: Record<MarginStatus, string> = {
  AMAN: "Aman",
  MENIPIS: "Menipis",
  KRITIS: "Kritis",
};

const STATUS_ORDER: Record<MarginStatus, number> = {
  KRITIS: 0,
  MENIPIS: 1,
  AMAN: 2,
};

const CATEGORY_ORDER: Record<string, number> = {
  "Bahan Utama": 0,
  Kemasan: 1,
  "Energi/Operasional": 2,
};

export interface ReportSummary {
  totalRecipes: number;
  totalIngredients: number;
  averageMargin: number;
  statusCounts: Record<MarginStatus, number>;
  needAdjust: number;
  totalHppBatch: number;
  totalRevenueBatch: number;
  totalProfitBatch: number;
}

export interface ReportIngredientRow {
  id: string;
  name: string;
  category: string;
  packageLabel: string;
  purchasePrice: number;
  pricePerBase: number;
  baseUnit: string;
  usedIn: number;
  updatedAtLabel: string;
}

export interface ReportRecipeRow {
  id: string;
  name: string;
  yieldLabel: string;
  targetMargin: number;
  hppPerUnit: number;
  sellingPrice: number;
  margin: number;
  status: MarginStatus;
  statusLabel: string;
  suggestedPrice: number;
  hppBatch: number;
  profitPerUnit: number;
  packagingPerUnit: number;
  energyCost: number;
  updatedAtLabel: string;
}

export interface ReportCompositionRow {
  recipeName: string;
  ingredientName: string;
  qty: number;
  baseUnit: string;
  unitPrice: number;
  cost: number;
  share: number;
}

export interface ReportModel {
  generatedAt: Date;
  summary: ReportSummary;
  ingredients: ReportIngredientRow[];
  recipes: ReportRecipeRow[];
  composition: ReportCompositionRow[];
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function dateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function dateTimeLabel(date: Date): string {
  const datePart = new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
  const timePart = new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(date)
    .replace(/\./g, ":");
  return `${datePart}, ${timePart}`;
}

export function buildReportModel(data: AppData, now = new Date()): ReportModel {
  const ingredientById = new Map(
    data.ingredients.map((ingredient) => [ingredient.id, ingredient]),
  );

  const mapped = data.recipes.map((recipe) => ({
    recipe,
    cost: computeRecipe(recipe, data.ingredients),
  }));

  const statusCounts: Record<MarginStatus, number> = {
    AMAN: 0,
    MENIPIS: 0,
    KRITIS: 0,
  };
  for (const item of mapped) statusCounts[item.cost.status] += 1;

  const sorted = [...mapped].sort((a, b) => {
    const byStatus = STATUS_ORDER[a.cost.status] - STATUS_ORDER[b.cost.status];
    if (byStatus !== 0) return byStatus;
    return a.cost.margin - b.cost.margin;
  });

  const recipes: ReportRecipeRow[] = sorted.map(({ recipe, cost }) => ({
    id: recipe.id,
    name: recipe.name,
    yieldLabel: `${formatNumber(recipe.yieldQty)} ${recipe.yieldUnit}`.trim(),
    targetMargin: recipe.targetMargin,
    hppPerUnit: cost.hppPerUnit,
    sellingPrice: recipe.sellingPrice,
    margin: cost.margin,
    status: cost.status,
    statusLabel: STATUS_LABEL[cost.status],
    suggestedPrice: cost.suggestedPrice,
    hppBatch: cost.hppBatch,
    profitPerUnit: cost.profitPerUnit,
    packagingPerUnit: recipe.packagingPerUnit,
    energyCost: recipe.energyCost,
    updatedAtLabel: formatTime(recipe.updatedAt),
  }));

  const composition: ReportCompositionRow[] = sorted.flatMap(
    ({ recipe, cost }) =>
      recipe.items
        .map((item): ReportCompositionRow | null => {
          const ingredient = ingredientById.get(item.ingredientId);
          if (!ingredient) return null;
          const unitPrice = pricePerBaseOf(ingredient);
          const itemCost = item.qty * unitPrice;
          return {
            recipeName: recipe.name,
            ingredientName: ingredient.name,
            qty: item.qty,
            baseUnit: baseUnitOf(ingredient.purchaseUnit),
            unitPrice,
            cost: itemCost,
            share:
              cost.ingredientCost > 0
                ? (itemCost / cost.ingredientCost) * 100
                : 0,
          };
        })
        .filter((row): row is ReportCompositionRow => row !== null)
        .sort((a, b) => b.cost - a.cost),
  );

  const ingredients: ReportIngredientRow[] = [...data.ingredients]
    .sort((a, b) => {
      const byCategory =
        (CATEGORY_ORDER[a.category] ?? 99) - (CATEGORY_ORDER[b.category] ?? 99);
      if (byCategory !== 0) return byCategory;
      return a.name.localeCompare(b.name, "id");
    })
    .map((ingredient) => ({
      id: ingredient.id,
      name: ingredient.name,
      category: ingredient.category,
      packageLabel: `${formatNumber(ingredient.purchaseQty)} ${ingredient.purchaseUnit}`,
      purchasePrice: ingredient.purchasePrice,
      pricePerBase: pricePerBaseOf(ingredient),
      baseUnit: baseUnitOf(ingredient.purchaseUnit),
      usedIn: recipesUsingIngredient(data.recipes, ingredient.id).length,
      updatedAtLabel: formatTime(ingredient.updatedAt),
    }));

  const summary: ReportSummary = {
    totalRecipes: mapped.length,
    totalIngredients: data.ingredients.length,
    averageMargin:
      mapped.length > 0
        ? mapped.reduce((total, item) => total + item.cost.margin, 0) /
          mapped.length
        : 0,
    statusCounts,
    needAdjust: mapped.filter((item) => item.cost.margin < item.recipe.targetMargin)
      .length,
    totalHppBatch: mapped.reduce((total, item) => total + item.cost.hppBatch, 0),
    totalRevenueBatch: mapped.reduce(
      (total, item) => total + item.cost.revenueBatch,
      0,
    ),
    totalProfitBatch: mapped.reduce(
      (total, item) => total + item.cost.profitBatch,
      0,
    ),
  };

  return {
    generatedAt: now,
    summary,
    ingredients,
    recipes,
    composition,
  };
}

const ACCENT: [number, number, number] = [30, 58, 47];
const WARN: [number, number, number] = [180, 83, 9];
const DANGER: [number, number, number] = [180, 35, 24];
const INK: [number, number, number] = [28, 28, 30];
const MUTED: [number, number, number] = [92, 92, 99];
const LINE: [number, number, number] = [227, 223, 214];
const SOFT: [number, number, number] = [247, 245, 240];

type TableDoc = import("jspdf").jsPDF & {
  lastAutoTable?: { finalY: number };
};

export async function downloadReportPdf(data: AppData) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const model = buildReportModel(data);
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const tableDoc = doc as TableDoc;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  let y = margin;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(19);
  doc.setTextColor(...INK);
  doc.text("Laporan Lengkap ModalKue", margin, y + 6);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(...MUTED);
  doc.text(
    "Kalkulator HPP & manajemen resep home bakery",
    margin,
    y + 12,
  );
  doc.text(
    `Dibuat ${dateTimeLabel(model.generatedAt)}`,
    pageWidth - margin,
    y + 6,
    { align: "right" },
  );

  doc.setDrawColor(...ACCENT);
  doc.setLineWidth(0.8);
  doc.line(margin, y + 16, pageWidth - margin, y + 16);
  y += 24;

  function section(title: string, startY: number): number {
    let nextY = startY;
    if (nextY > pageHeight - 38) {
      doc.addPage();
      nextY = margin;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(...ACCENT);
    doc.text(title, margin, nextY);
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.3);
    doc.line(margin, nextY + 2.4, pageWidth - margin, nextY + 2.4);
    return nextY + 8;
  }

  function lastY(fallback: number): number {
    return tableDoc.lastAutoTable?.finalY ?? fallback;
  }

  y = section("Ringkasan Usaha", y);
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: "plain",
    styles: {
      font: "helvetica",
      fontSize: 9,
      cellPadding: 2,
      textColor: INK,
      lineColor: LINE,
      lineWidth: 0.1,
    },
    columnStyles: {
      0: { cellWidth: contentWidth * 0.42, textColor: MUTED },
      1: { cellWidth: contentWidth * 0.58, fontStyle: "bold" },
    },
    body: [
      ["Total resep aktif", `${model.summary.totalRecipes} produk`],
      ["Total bahan baku", `${model.summary.totalIngredients} bahan`],
      ["Rata-rata margin", formatPercent(model.summary.averageMargin)],
      [
        "Status margin",
        `${model.summary.statusCounts.AMAN} aman, ${model.summary.statusCounts.MENIPIS} menipis, ${model.summary.statusCounts.KRITIS} kritis`,
      ],
      ["Resep perlu penyesuaian", `${model.summary.needAdjust} resep`],
      ["Total modal per batch", formatRupiah(model.summary.totalHppBatch)],
      ["Total omzet per batch", formatRupiah(model.summary.totalRevenueBatch)],
      ["Total laba per batch", formatRupiah(model.summary.totalProfitBatch)],
    ],
  });
  y = lastY(y) + 8;

  y = section("Resep & Margin", y);
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: "striped",
    head: [
      [
        "Produk",
        "Hasil",
        "Target",
        "HPP/Unit",
        "Harga Jual",
        "Margin",
        "Status",
        "Saran Harga",
      ],
    ],
    body: model.recipes.map((row) => [
      row.name,
      row.yieldLabel,
      formatPercent(row.targetMargin),
      formatRupiah(row.hppPerUnit),
      formatRupiah(row.sellingPrice),
      formatPercent(row.margin),
      row.statusLabel,
      formatRupiah(row.suggestedPrice),
    ]),
    styles: {
      font: "helvetica",
      fontSize: 7.6,
      cellPadding: 1.8,
      overflow: "linebreak",
      textColor: INK,
      lineColor: LINE,
      lineWidth: 0.1,
    },
    headStyles: {
      fillColor: ACCENT,
      textColor: 255,
      fontStyle: "bold",
      fontSize: 7.6,
    },
    alternateRowStyles: { fillColor: SOFT },
    columnStyles: {
      0: { cellWidth: 44 },
      1: { cellWidth: 20 },
      2: { cellWidth: 14, halign: "right" },
      3: { cellWidth: 23, halign: "right" },
      4: { cellWidth: 23, halign: "right" },
      5: { cellWidth: 16, halign: "right" },
      6: { cellWidth: 18, halign: "center" },
      7: { cellWidth: 22, halign: "right" },
    },
    didParseCell: (hook) => {
      if (hook.section === "body" && hook.column.index === 6) {
        const status = model.recipes[hook.row.index]?.status;
        hook.cell.styles.textColor =
          status === "AMAN" ? ACCENT : status === "MENIPIS" ? WARN : DANGER;
        hook.cell.styles.fontStyle = "bold";
      }
    },
  });
  y = lastY(y) + 8;

  y = section("Bahan Baku", y);
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: "striped",
    head: [
      [
        "Bahan",
        "Kategori",
        "Kemasan",
        "Harga Beli",
        "Harga/Satuan Dasar",
        "Dipakai",
      ],
    ],
    body: model.ingredients.map((row) => [
      row.name,
      row.category,
      row.packageLabel,
      formatRupiah(row.purchasePrice),
      `${formatRupiahPrecise(row.pricePerBase)} / ${row.baseUnit}`,
      `${row.usedIn} resep`,
    ]),
    styles: {
      font: "helvetica",
      fontSize: 7.8,
      cellPadding: 1.9,
      overflow: "linebreak",
      textColor: INK,
      lineColor: LINE,
      lineWidth: 0.1,
    },
    headStyles: {
      fillColor: ACCENT,
      textColor: 255,
      fontStyle: "bold",
      fontSize: 7.8,
    },
    alternateRowStyles: { fillColor: SOFT },
    columnStyles: {
      0: { cellWidth: 48 },
      1: { cellWidth: 30 },
      2: { cellWidth: 30 },
      3: { cellWidth: 24, halign: "right" },
      4: { cellWidth: 32, halign: "right" },
      5: { cellWidth: 16, halign: "right" },
    },
  });
  y = lastY(y) + 8;

  y = section("Rincian Komposisi Resep", y);
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: "striped",
    head: [["Resep", "Bahan", "Takaran", "Harga/Unit", "Biaya", "Porsi"]],
    body: model.composition.map((row) => [
      row.recipeName,
      row.ingredientName,
      `${formatNumber(row.qty)} ${row.baseUnit}`,
      formatRupiahPrecise(row.unitPrice),
      formatRupiah(row.cost),
      formatPercent(row.share),
    ]),
    styles: {
      font: "helvetica",
      fontSize: 7.4,
      cellPadding: 1.7,
      overflow: "linebreak",
      textColor: INK,
      lineColor: LINE,
      lineWidth: 0.1,
    },
    headStyles: {
      fillColor: ACCENT,
      textColor: 255,
      fontStyle: "bold",
      fontSize: 7.4,
    },
    alternateRowStyles: { fillColor: SOFT },
    columnStyles: {
      0: { cellWidth: 38 },
      1: { cellWidth: 45 },
      2: { cellWidth: 28, halign: "right" },
      3: { cellWidth: 24, halign: "right" },
      4: { cellWidth: 24, halign: "right" },
      5: { cellWidth: 20, halign: "right" },
    },
  });

  const pageCount = doc.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.3);
    doc.line(margin, pageHeight - 13, pageWidth - margin, pageHeight - 13);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text("ModalKue - laporan HPP & manajemen resep", margin, pageHeight - 8);
    doc.text(
      `Halaman ${page} dari ${pageCount}`,
      pageWidth - margin,
      pageHeight - 8,
      { align: "right" },
    );
  }

  doc.save(`ModalKue-Laporan-${dateKey(model.generatedAt)}.pdf`);
}

export async function downloadReportXlsx(data: AppData) {
  const XLSX = await import("xlsx");
  const model = buildReportModel(data);
  const workbook = XLSX.utils.book_new();

  const summaryRows: (string | number)[][] = [
    ["Laporan Lengkap ModalKue"],
    ["Dibuat", dateTimeLabel(model.generatedAt)],
    [],
    ["Ringkasan Usaha", "Nilai"],
    ["Total resep aktif", model.summary.totalRecipes],
    ["Total bahan baku", model.summary.totalIngredients],
    ["Rata-rata margin (%)", round2(model.summary.averageMargin)],
    ["Resep aman", model.summary.statusCounts.AMAN],
    ["Resep menipis", model.summary.statusCounts.MENIPIS],
    ["Resep kritis", model.summary.statusCounts.KRITIS],
    ["Resep perlu penyesuaian", model.summary.needAdjust],
    ["Total modal per batch (Rp)", round2(model.summary.totalHppBatch)],
    ["Total omzet per batch (Rp)", round2(model.summary.totalRevenueBatch)],
    ["Total laba per batch (Rp)", round2(model.summary.totalProfitBatch)],
  ];
  const summarySheet = XLSX.utils.aoa_to_sheet(summaryRows);
  summarySheet["!cols"] = [{ wch: 32 }, { wch: 26 }];
  XLSX.utils.book_append_sheet(workbook, summarySheet, "Ringkasan");

  const ingredientRows: (string | number)[][] = [
    [
      "Bahan",
      "Kategori",
      "Kemasan",
      "Harga Beli (Rp)",
      "Harga per Satuan Dasar",
      "Satuan Dasar",
      "Dipakai di Resep",
      "Diperbarui",
    ],
    ...model.ingredients.map((row) => [
      row.name,
      row.category,
      row.packageLabel,
      round2(row.purchasePrice),
      round2(row.pricePerBase),
      row.baseUnit,
      row.usedIn,
      row.updatedAtLabel,
    ]),
  ];
  const ingredientSheet = XLSX.utils.aoa_to_sheet(ingredientRows);
  ingredientSheet["!cols"] = [
    { wch: 30 },
    { wch: 18 },
    { wch: 16 },
    { wch: 16 },
    { wch: 22 },
    { wch: 12 },
    { wch: 16 },
    { wch: 20 },
  ];
  ingredientSheet["!autofilter"] = {
    ref: `A1:H${ingredientRows.length}`,
  };
  XLSX.utils.book_append_sheet(workbook, ingredientSheet, "Bahan Baku");

  const recipeRows: (string | number)[][] = [
    [
      "Produk",
      "Hasil",
      "Target Margin (%)",
      "HPP per Unit (Rp)",
      "Harga Jual per Unit (Rp)",
      "Margin Aktual (%)",
      "Status",
      "Saran Harga (Rp)",
      "HPP per Batch (Rp)",
      "Laba per Unit (Rp)",
      "Kemasan per Unit (Rp)",
      "Energi per Batch (Rp)",
      "Diperbarui",
    ],
    ...model.recipes.map((row) => [
      row.name,
      row.yieldLabel,
      round2(row.targetMargin),
      round2(row.hppPerUnit),
      round2(row.sellingPrice),
      round2(row.margin),
      row.statusLabel,
      round2(row.suggestedPrice),
      round2(row.hppBatch),
      round2(row.profitPerUnit),
      round2(row.packagingPerUnit),
      round2(row.energyCost),
      row.updatedAtLabel,
    ]),
  ];
  const recipeSheet = XLSX.utils.aoa_to_sheet(recipeRows);
  recipeSheet["!cols"] = [
    { wch: 32 },
    { wch: 14 },
    { wch: 16 },
    { wch: 18 },
    { wch: 22 },
    { wch: 16 },
    { wch: 12 },
    { wch: 18 },
    { wch: 20 },
    { wch: 18 },
    { wch: 20 },
    { wch: 20 },
    { wch: 20 },
  ];
  recipeSheet["!autofilter"] = { ref: `A1:M${recipeRows.length}` };
  XLSX.utils.book_append_sheet(workbook, recipeSheet, "Resep");

  const compositionRows: (string | number)[][] = [
    [
      "Resep",
      "Bahan",
      "Takaran",
      "Satuan",
      "Harga per Satuan (Rp)",
      "Biaya (Rp)",
      "Porsi (%)",
    ],
    ...model.composition.map((row) => [
      row.recipeName,
      row.ingredientName,
      round2(row.qty),
      row.baseUnit,
      round2(row.unitPrice),
      round2(row.cost),
      round2(row.share),
    ]),
  ];
  const compositionSheet = XLSX.utils.aoa_to_sheet(compositionRows);
  compositionSheet["!cols"] = [
    { wch: 30 },
    { wch: 30 },
    { wch: 14 },
    { wch: 12 },
    { wch: 22 },
    { wch: 16 },
    { wch: 12 },
  ];
  compositionSheet["!autofilter"] = {
    ref: `A1:G${compositionRows.length}`,
  };
  XLSX.utils.book_append_sheet(workbook, compositionSheet, "Komposisi");

  XLSX.writeFile(workbook, `ModalKue-Laporan-${dateKey(model.generatedAt)}.xlsx`);
}

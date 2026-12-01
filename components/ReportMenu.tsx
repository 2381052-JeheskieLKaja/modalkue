"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { downloadReportPdf, downloadReportXlsx } from "@/lib/report";
import { useApp } from "@/lib/store";
import { Button, cn } from "./ui";

type ReportFormat = "pdf" | "xlsx";

const formats: Array<{
  id: ReportFormat;
  label: string;
  description: string;
  badge: string;
}> = [
  {
    id: "pdf",
    label: "Laporan PDF",
    description: "Ringkasan, resep, bahan, dan komposisi siap cetak.",
    badge: "PDF",
  },
  {
    id: "xlsx",
    label: "Data Excel",
    description: "Empat lembar kerja terpisah untuk diolah lagi.",
    badge: "XLSX",
  },
];

export function ReportMenu() {
  const { data, notify } = useApp();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<ReportFormat | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    function handlePointer(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("mousedown", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const run = useCallback(
    async (format: ReportFormat) => {
      if (busy) return;
      if (data.recipes.length === 0 && data.ingredients.length === 0) {
        setOpen(false);
        notify("Belum ada data bahan atau resep untuk diekspor.", "warning");
        return;
      }
      setBusy(format);
      setOpen(false);
      try {
        if (format === "pdf") {
          await downloadReportPdf(data);
        } else {
          await downloadReportXlsx(data);
        }
        notify(
          format === "pdf"
            ? "Laporan PDF berhasil diunduh."
            : "Laporan Excel berhasil diunduh.",
          "success",
        );
      } catch (error) {
        notify(
          error instanceof Error
            ? `Gagal membuat laporan: ${error.message}`
            : "Gagal membuat laporan. Coba lagi.",
          "danger",
        );
      } finally {
        setBusy(null);
      }
    },
    [busy, data, notify],
  );

  return (
    <div ref={rootRef} className="relative">
      <Button
        ref={triggerRef}
        variant="secondary"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-controls="report-menu"
        disabled={busy !== null}
        className="gap-1.5"
      >
        {busy ? "Menyiapkan..." : "Ekspor laporan"}
        <svg
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
          className={cn(
            "h-3 w-3 transition-transform duration-150",
            open && "rotate-180",
          )}
        >
          <path
            d="m4 6 4 4 4-4"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </Button>

      {open ? (
        <div
          id="report-menu"
          role="menu"
          aria-label="Pilih format laporan"
          className="absolute left-0 top-[calc(100%+0.45rem)] z-50 w-72 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-white/80 bg-white/95 p-1.5 shadow-xl shadow-black/10 backdrop-blur-xl sm:left-auto sm:right-0"
        >
          <p className="px-3 pb-1.5 pt-2 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-faint">
            Unduh laporan lengkap
          </p>
          {formats.map((format) => (
            <button
              key={format.id}
              type="button"
              role="menuitem"
              disabled={busy !== null}
              onClick={() => void run(format.id)}
              className="flex w-full cursor-pointer items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-[#f1f4ef] focus-visible:bg-[#f1f4ef] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="mt-0.5 inline-flex h-7 w-11 shrink-0 items-center justify-center rounded-md border border-[#b7d4c1] bg-[#dcebe1] text-[9px] font-bold tracking-[0.04em] text-accent">
                {format.badge}
              </span>
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold text-ink">
                  {format.label}
                </span>
                <span className="mt-0.5 block text-[11.5px] leading-4 text-muted">
                  {format.description}
                </span>
              </span>
            </button>
          ))}
          <p className="border-t border-[#ebe7de] px-3 pb-1.5 pt-2 text-[10.5px] leading-4 text-faint">
            File laporan dibuat langsung dari data aktif Anda.
          </p>
        </div>
      ) : null}
    </div>
  );
}

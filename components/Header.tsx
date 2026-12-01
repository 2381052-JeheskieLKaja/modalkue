"use client";

import { useEffect, useRef, useState } from "react";
import { Guide } from "./Guide";
import { Button, Modal, cn } from "./ui";

export type TabId = "ringkasan" | "bahan" | "resep" | "simulasi";

export const TABS: { id: TabId; label: string; desc: string }[] = [
  {
    id: "ringkasan",
    label: "Ringkasan",
    desc: "Kesehatan margin produk",
  },
  {
    id: "bahan",
    label: "Bahan Baku",
    desc: "Harga & stok bahan",
  },
  {
    id: "resep",
    label: "Resep",
    desc: "Komposisi dan HPP",
  },
  {
    id: "simulasi",
    label: "Simulasi",
    desc: "Dampak kenaikan harga",
  },
];

export function Header({
  active,
  onChange,
  onReset,
}: {
  active: TabId;
  onChange: (tab: TabId) => void;
  onReset: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        toggleRef.current?.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  function selectTab(tab: TabId) {
    setMenuOpen(false);
    onChange(tab);
  }

  return (
    <>
      {menuOpen ? (
        <div
          className="animate-fade-in fixed inset-0 z-30 bg-ink/20 backdrop-blur-[2px]"
          aria-hidden
          onClick={() => setMenuOpen(false)}
        />
      ) : null}

      <header className="sticky top-0 z-40 px-3 pt-3 sm:px-4">
        <div className="glass relative mx-auto max-w-6xl rounded-3xl px-3 sm:px-4">
          {/* Top bar */}
          <div className="flex h-14 items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span
                role="img"
                aria-label="ModalKue"
                className="block h-7 shrink-0 rounded-lg bg-no-repeat sm:h-8"
                style={{
                  aspectRatio: "532 / 130",
                  backgroundImage: "url('/new-logo.png')",
                  backgroundSize: "145.49% auto",
                  backgroundPosition: "54.13% 50%",
                }}
              />
              <span className="hidden h-6 w-px shrink-0 bg-line/80 sm:block" />
              <span className="hidden text-[10.5px] leading-4 text-faint sm:block">
                Kalkulator HPP
                <br />
                & margin resep
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <span className="hidden items-center gap-1.5 rounded-full border border-white/60 bg-white/40 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.08em] text-faint backdrop-blur-xl md:inline-flex">
                <span className="size-1.5 rounded-full bg-accent/70" />
                Tersimpan lokal
              </span>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setGuideOpen(true);
                }}
                aria-label="Panduan penggunaan"
                title="Panduan penggunaan"
                className="grid size-9 cursor-pointer place-items-center rounded-full border border-white/70 bg-white/55 text-muted shadow-sm shadow-black/5 backdrop-blur-xl transition-all hover:bg-white/75 hover:text-ink active:scale-95"
              >
                <HelpIcon className="size-4" />
              </button>
              <button
                ref={toggleRef}
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                aria-expanded={menuOpen}
                aria-controls="main-menu"
                aria-label={menuOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
                className="relative grid size-9 cursor-pointer place-items-center rounded-full border border-white/70 bg-white/55 text-ink shadow-sm shadow-black/5 backdrop-blur-xl transition-all hover:bg-white/75 active:scale-95"
              >
                <span aria-hidden className="flex w-4 flex-col items-end gap-[3px]">
                  <span
                    className={cn(
                      "h-[1.5px] rounded-full bg-current transition-all duration-200",
                      menuOpen
                        ? "w-4 translate-y-[4.5px] rotate-45"
                        : "w-4",
                    )}
                  />
                  <span
                    className={cn(
                      "h-[1.5px] rounded-full bg-current transition-all duration-200",
                      menuOpen ? "w-0 opacity-0" : "w-3",
                    )}
                  />
                  <span
                    className={cn(
                      "h-[1.5px] rounded-full bg-current transition-all duration-200",
                      menuOpen
                        ? "w-4 -translate-y-[4.5px] -rotate-45"
                        : "w-4",
                    )}
                  />
                </span>
              </button>
            </div>
          </div>

          {/* Dropdown menu */}
          {menuOpen ? (
            <div
              id="main-menu"
              ref={menuRef}
              className="absolute inset-x-0 top-[calc(100%+0.5rem)] z-50 origin-top animate-scale-in"
            >
              <div className="glass-strong max-h-[calc(100dvh-6.5rem)] overflow-y-auto scrollbar-thin rounded-3xl p-2">
                <nav aria-label="Navigasi utama" className="space-y-1">
                  {TABS.map((tab) => {
                    const isActive = active === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => selectTab(tab.id)}
                        aria-current={isActive ? "page" : undefined}
                        className={cn(
                          "group flex w-full cursor-pointer items-center gap-3 rounded-2xl px-2.5 py-2.5 text-left transition-colors duration-150",
                          isActive
                            ? "bg-accent text-white shadow-md shadow-accent/20"
                            : "text-ink hover:bg-white/55",
                        )}
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block text-[13px] font-semibold leading-tight">
                            {tab.label}
                          </span>
                          <span
                            className={cn(
                              "mt-0.5 block text-[11px] leading-tight",
                              isActive ? "text-white/70" : "text-faint",
                            )}
                          >
                            {tab.desc}
                          </span>
                        </span>
                        {isActive ? (
                          <span className="grid size-5 shrink-0 place-items-center rounded-full bg-white/20 text-white">
                            <CheckIcon className="size-3" />
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </nav>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setGuideOpen(true);
                  }}
                  className="group flex w-full cursor-pointer items-center gap-3 rounded-2xl px-2.5 py-2.5 text-left text-ink transition-colors duration-150 hover:bg-white/55"
                >
                  {/* <span className="grid size-8 shrink-0 place-items-center rounded-xl border border-white/60 bg-white/50 text-accent transition-colors group-hover:bg-white/70">
                    <HelpIcon className="size-4" />
                  </span> */}
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-semibold leading-tight">
                      Panduan penggunaan
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-tight text-faint">
                      Langkah singkat memakai ModalKue
                    </span>
                  </span>
                </button>

                <div className="my-2 h-px bg-white/60" />

                <div className="flex items-center justify-between gap-2 px-1.5 pb-1">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.08em] text-faint">
                    <span className="size-1.5 rounded-full bg-accent/70" />
                    Tersimpan lokal
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setConfirmOpen(true);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-danger/20 bg-danger-soft/60 px-2.5 py-1 text-[11px] font-medium text-danger transition-colors hover:bg-danger-soft active:scale-[0.97]"
                    title="Muat ulang data contoh. Perubahan yang tersimpan akan hilang."
                  >
                    <ResetIcon className="size-3.5" />
                    Reset data
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </header>

      {/* Reset confirmation modal */}
      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Reset data contoh?"
        description="Semua data yang telah Anda masukkan akan hilang dan digantikan data contoh bawaan."
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmOpen(false)}>
              Batal
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                setConfirmOpen(false);
                onReset();
              }}
            >
              Ya, reset sekarang
            </Button>
          </>
        }
      >
        <div className="rounded-2xl border border-warn/25 bg-warn-soft/80 px-4 py-3.5 backdrop-blur-xl">
          <p className="text-[13px] font-semibold text-[#7c3a06]">
            Tindakan ini tidak dapat dibatalkan
          </p>
          <p className="mt-1 text-[12.5px] leading-5 text-[#7c3a06]/80">
            Resep dan bahan yang sudah Anda simpan di perangkat ini akan dihapus semua dan digantikan dengan data contoh home bakery.
          </p>
        </div>
      </Modal>

      <Guide
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        onNavigate={(tab) => {
          setGuideOpen(false);
          onChange(tab);
        }}
      />
    </>
  );
}

/* ─── Icons ─────────────────────────────────────────────────────────────── */

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      <path d="m5 12 4.5 4.5L19 7" />
    </svg>
  );
}

function HelpIcon({ className }: { className?: string }) {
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
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9.2a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.8-.9 1.5v.5" />
      <path d="M12 17h.01" />
    </svg>
  );
}

function ResetIcon({ className }: { className?: string }) {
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
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
    </svg>
  );
}

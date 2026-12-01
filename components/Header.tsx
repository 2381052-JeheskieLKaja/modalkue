"use client";

import {
  BookOpen,
  Cloud,
  CloudOff,
  HelpCircle,
  LayoutDashboard,
  LogIn,
  LogOut,
  Package,
  RefreshCw,
  RotateCcw,
  TrendingUp,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useApp } from "@/lib/store";
import { Guide } from "./Guide";
import { Button, Modal, cn } from "./ui";

export type TabId = "ringkasan" | "bahan" | "resep" | "simulasi";

export const TABS: {
  id: TabId;
  label: string;
  shortLabel: string;
  desc: string;
  icon: typeof LayoutDashboard;
}[] = [
  {
    id: "ringkasan",
    label: "Ringkasan",
    shortLabel: "Ringkasan",
    desc: "Kesehatan margin produk",
    icon: LayoutDashboard,
  },
  {
    id: "bahan",
    label: "Bahan Baku",
    shortLabel: "Bahan",
    desc: "Harga & stok bahan",
    icon: Package,
  },
  {
    id: "resep",
    label: "Resep",
    shortLabel: "Resep",
    desc: "Komposisi dan HPP",
    icon: BookOpen,
  },
  {
    id: "simulasi",
    label: "Simulasi",
    shortLabel: "Simulasi",
    desc: "Dampak kenaikan harga",
    icon: TrendingUp,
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
  const {
    user,
    authReady,
    authBusy,
    cloudStatus,
    signInWithGoogle,
    signOutUser,
  } = useApp();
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

  const statusLabel = user
    ? cloudStatus === "syncing"
      ? "Menyinkronkan…"
      : cloudStatus === "error"
        ? "Gangguan cloud"
        : "Tersimpan di Cloud"
    : "Mode Lokal";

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
          <div className="flex h-14 items-center justify-between gap-2 sm:gap-3">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => selectTab("ringkasan")}
                className="flex cursor-pointer items-center gap-2.5 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
                aria-label="ModalKue - Kembali ke Ringkasan"
              >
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
              </button>
              <span className="hidden h-6 w-px shrink-0 bg-line/80 xl:block" />
              <span className="hidden text-[10.5px] leading-4 text-faint xl:block">
                Kalkulator HPP
                <br />
                &amp; margin resep
              </span>
            </div>

            {/* Desktop inline tab navigation */}
            <nav
              aria-label="Navigasi utama desktop"
              className="hidden items-center gap-1 rounded-full border border-white/60 bg-white/40 p-1 backdrop-blur-xl md:flex"
            >
              {TABS.map((tab) => {
                const isActive = active === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => selectTab(tab.id)}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "cursor-pointer whitespace-nowrap rounded-full px-3 py-1.5 text-[12px] font-medium transition-all duration-150",
                      isActive
                        ? "bg-accent text-white shadow-sm shadow-accent/20"
                        : "text-muted hover:bg-white/60 hover:text-ink",
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </nav>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              {/* Cloud / Auth status */}
              {authReady ? (
                user ? (
                  <span
                    title={`Masuk sebagai ${user.email ?? user.displayName ?? "Pengguna"}`}
                    className="hidden items-center gap-1.5 rounded-full border border-accent/20 bg-accent-soft/80 px-2.5 py-1 text-[10.5px] font-medium text-accent backdrop-blur-xl lg:inline-flex"
                  >
                    {cloudStatus === "syncing" ? (
                      <RefreshCw className="size-3 animate-spin" aria-hidden />
                    ) : (
                      <Cloud className="size-3" aria-hidden />
                    )}
                    {statusLabel}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => void signInWithGoogle()}
                    disabled={authBusy}
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-accent/25 bg-accent-soft/80 px-2.5 text-[11px] font-semibold text-accent transition-colors hover:bg-accent-soft active:scale-95 disabled:opacity-50"
                    title="Masuk dengan Google agar resep dan bahan tersimpan permanen di database cloud"
                  >
                    <LogIn className="size-3.5" aria-hidden />
                    <span className="hidden sm:inline">
                      {authBusy ? "Membuka…" : "Masuk Google"}
                    </span>
                    <span className="sm:hidden">Masuk</span>
                  </button>
                )
              ) : null}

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
                <HelpCircle className="size-4" aria-hidden />
              </button>

              <button
                ref={toggleRef}
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                aria-expanded={menuOpen}
                aria-controls="main-menu"
                aria-label={menuOpen ? "Tutup menu pengaturan" : "Buka menu pengaturan"}
                className="relative grid size-9 cursor-pointer place-items-center rounded-full border border-white/70 bg-white/55 text-ink shadow-sm shadow-black/5 backdrop-blur-xl transition-all hover:bg-white/75 active:scale-95"
              >
                <span aria-hidden className="flex w-4 flex-col items-end gap-[3px]">
                  <span
                    className={cn(
                      "h-[1.5px] rounded-full bg-current transition-all duration-200",
                      menuOpen ? "w-4 translate-y-[4.5px] rotate-45" : "w-4",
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
                      menuOpen ? "w-4 -translate-y-[4.5px] -rotate-45" : "w-4",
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
              className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-full max-w-sm origin-top-right animate-scale-in"
            >
              <div className="glass-strong max-h-[calc(100dvh-6.5rem)] overflow-y-auto scrollbar-thin rounded-3xl p-2.5">
                {/* Account card */}
                <div className="mb-2 rounded-2xl border border-white/60 bg-white/50 p-3">
                  {user ? (
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-[12.5px] font-semibold text-ink">
                          {user.displayName || "Pengguna ModalKue"}
                        </p>
                        <p className="truncate text-[11px] text-muted">
                          {user.email}
                        </p>
                        <p className="mt-1 inline-flex items-center gap-1 text-[10.5px] font-medium text-accent">
                          <Cloud className="size-3" aria-hidden />
                          {statusLabel}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setMenuOpen(false);
                          void signOutUser();
                        }}
                        disabled={authBusy}
                      >
                        <LogOut className="size-3.5" aria-hidden />
                        Keluar
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-[12px] font-semibold text-ink">
                        <CloudOff className="size-4 text-muted" aria-hidden />
                        <span>Penyimpanan Mode Lokal</span>
                      </div>
                      <p className="text-[11px] leading-4 text-muted">
                        Data saat ini tersimpan di browser ini. Masuk dengan Google
                        agar bahan &amp; resep tersimpan permanen di cloud.
                      </p>
                      <Button
                        variant="primary"
                        size="sm"
                        className="w-full"
                        onClick={() => {
                          setMenuOpen(false);
                          void signInWithGoogle();
                        }}
                        disabled={authBusy}
                      >
                        <LogIn className="size-3.5" aria-hidden />
                        {authBusy ? "Menghubungkan…" : "Masuk & Sinkronkan ke Cloud"}
                      </Button>
                    </div>
                  )}
                </div>

                <nav aria-label="Navigasi menu" className="space-y-1 md:hidden">
                  {TABS.map((tab) => {
                    const isActive = active === tab.id;
                    const Icon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => selectTab(tab.id)}
                        aria-current={isActive ? "page" : undefined}
                        className={cn(
                          "group flex w-full cursor-pointer items-center gap-3 rounded-2xl px-2.5 py-2 text-left transition-colors duration-150",
                          isActive
                            ? "bg-accent text-white shadow-md shadow-accent/20"
                            : "text-ink hover:bg-white/55",
                        )}
                      >
                        <Icon className="size-4 shrink-0" aria-hidden />
                        <span className="min-w-0 flex-1">
                          <span className="block text-[13px] font-semibold leading-tight">
                            {tab.label}
                          </span>
                          <span
                            className={cn(
                              "mt-0.5 block text-[11px] leading-tight",
                              isActive ? "text-white/75" : "text-faint",
                            )}
                          >
                            {tab.desc}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </nav>

                <div className="my-2 h-px bg-white/60 md:hidden" />

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setGuideOpen(true);
                  }}
                  className="group flex w-full cursor-pointer items-center gap-3 rounded-2xl px-2.5 py-2 text-left text-ink transition-colors duration-150 hover:bg-white/55"
                >
                  <HelpCircle className="size-4 shrink-0 text-accent" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-semibold leading-tight">
                      Panduan penggunaan
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-tight text-faint">
                      Cara menghitung HPP &amp; margin dengan mudah
                    </span>
                  </span>
                </button>

                <div className="my-2 h-px bg-white/60" />

                <div className="flex items-center justify-between gap-2 px-1.5 pb-1">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.08em] text-faint">
                    <span
                      className={cn(
                        "size-1.5 rounded-full",
                        user ? "bg-accent" : "bg-warn",
                      )}
                    />
                    {statusLabel}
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
                    <RotateCcw className="size-3" aria-hidden />
                    Reset data
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </header>

      {/* Mobile bottom floating navigation */}
      <nav
        aria-label="Navigasi bawah mobile"
        className="fixed inset-x-3 bottom-3 z-40 md:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="glass-nav mx-auto grid max-w-md grid-cols-4 gap-1 rounded-full p-1.5">
          {TABS.map((tab) => {
            const isActive = active === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => selectTab(tab.id)}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-full py-1.5 text-[10.5px] font-medium transition-all",
                  isActive
                    ? "bg-accent text-white shadow-sm shadow-accent/25"
                    : "text-muted hover:text-ink",
                )}
              >
                <Icon className="size-4" aria-hidden />
                <span>{tab.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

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
            {user
              ? "Resep dan bahan yang tersimpan di akun Anda akan dihapus dan digantikan dengan data contoh home bakery."
              : "Resep dan bahan yang sudah Anda simpan di perangkat ini akan dihapus semua dan digantikan dengan data contoh home bakery."}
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

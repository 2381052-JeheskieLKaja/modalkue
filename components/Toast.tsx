"use client";

import { useEffect, useState } from "react";
import { useApp } from "@/lib/store";

const toneStyles: Record<
  string,
  { bar: string; label: string; labelColor: string }
> = {
  default: {
    bar: "bg-white/40",
    label: "Info",
    labelColor: "text-white/65",
  },
  success: {
    bar: "bg-emerald-400",
    label: "Berhasil",
    labelColor: "text-emerald-300",
  },
  warning: {
    bar: "bg-amber-400",
    label: "Perhatian",
    labelColor: "text-amber-300",
  },
  danger: {
    bar: "bg-red-400",
    label: "Gagal",
    labelColor: "text-red-300",
  },
};

const TOAST_DURATION = 5000;

export function Toast() {
  const { toast, dismissToast } = useApp();
  const [exitingId, setExitingId] = useState<number | null>(null);

  // Auto-dismiss with exit animation
  useEffect(() => {
    if (!toast) return;
    const currentId = toast.id;
    const exitTimer = window.setTimeout(() => {
      setExitingId(currentId);
    }, TOAST_DURATION);
    const removeTimer = window.setTimeout(() => {
      dismissToast();
    }, TOAST_DURATION + 220);
    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(removeTimer);
    };
  }, [toast, dismissToast]);

  if (!toast) return null;

  const exiting = exitingId === toast.id;
  const style = toneStyles[toast.tone] ?? toneStyles.default;

  function handleDismiss() {
    if (!toast) return;
    setExitingId(toast.id);
    window.setTimeout(dismissToast, 220);
  }

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex justify-center px-4 md:bottom-6"
      role="status"
      aria-live="polite"
    >
      <div
        key={toast.id}
        className={`glass-dark pointer-events-auto w-full max-w-sm overflow-hidden rounded-2xl shadow-2xl ${exiting ? "animate-toast-out" : "animate-toast-in"}`}
      >
        {/* Countdown bar */}
        <div
          className={`h-[3px] w-full ${style.bar} animate-countdown opacity-60`}
          style={{ animationDuration: `${TOAST_DURATION}ms` }}
        />

        <div className="flex items-start gap-3 px-4 py-3">
          <div className="flex-1">
            <p
              className={`text-[10px] font-semibold uppercase tracking-[0.1em] ${style.labelColor}`}
            >
              {style.label}
            </p>
            <p className="mt-0.5 text-[12.5px] leading-5 text-white">
              {toast.message}
            </p>
          </div>

          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Tutup notifikasi"
            className="shrink-0 cursor-pointer rounded-full px-2 py-1 text-[11px] font-medium text-white/60 transition-colors hover:bg-white/10 hover:text-white active:scale-95"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}

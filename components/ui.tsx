"use client";

import { HelpCircle } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { MarginStatus } from "@/lib/types";

export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

type ButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "danger"
  | "edit"
  | "dangerSolid";
type ButtonSize = "sm" | "md";

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    "border border-accent/80 bg-accent text-white shadow-lg shadow-accent/20 hover:bg-accent-mid active:bg-[#12241d]",
  secondary:
    "border border-white/70 bg-white/55 text-ink shadow-sm shadow-black/5 backdrop-blur-xl hover:border-white/90 hover:bg-white/75 active:bg-white/85",
  ghost:
    "border border-transparent bg-transparent text-muted hover:bg-white/45 hover:text-ink active:bg-white/60",
  danger:
    "border border-danger/25 bg-danger-soft/70 text-danger backdrop-blur-xl hover:bg-danger-soft active:bg-[#f3dedb]",
  edit:
    "border border-[#b7d4c1] bg-[#dcebe1] text-accent hover:bg-[#cfe4d7] active:bg-[#c2dbc9]",
  dangerSolid:
    "border border-danger bg-danger text-white hover:bg-[#9a1e14] active:bg-[#7f190f]",
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-[12px]",
  md: "h-10 px-4 text-[13.5px]",
};

export function Button({
  variant = "secondary",
  size = "md",
  className,
  type = "button",
  ...props
}: React.ComponentPropsWithRef<"button"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full font-medium transition-all duration-150 active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-40",
        buttonVariants[variant],
        buttonSizes[size],
        className,
      )}
      {...props}
    />
  );
}

/* ─── HelpTip ──────────────────────────────────────────────────────────── */

export function HelpTip({
  label,
  text,
}: {
  label: string;
  text: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <span ref={rootRef} className="relative inline-flex items-center align-middle">
      <button
        type="button"
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-label={label}
        aria-expanded={open}
        className="inline-flex size-4 cursor-pointer items-center justify-center rounded-full text-faint transition-colors hover:bg-white/60 hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
      >
        <HelpCircle className="size-3.5" aria-hidden />
      </button>
      {open ? (
        <span
          role="tooltip"
          className="glass-strong absolute bottom-full left-1/2 z-50 mb-2 w-60 -translate-x-1/2 rounded-2xl p-3 text-left text-[11.5px] font-normal leading-4 text-ink shadow-xl"
        >
          {text}
        </span>
      ) : null}
    </span>
  );
}

/* ─── Status Badge ─────────────────────────────────────────────────────── */

const statusStyles: Record<MarginStatus, string> = {
  AMAN: "bg-accent text-white",
  MENIPIS: "bg-warn text-white",
  KRITIS: "bg-danger text-white",
};

const statusLabels: Record<MarginStatus, string> = {
  AMAN: "Aman",
  MENIPIS: "Menipis",
  KRITIS: "Kritis",
};

export function StatusBadge({ status }: { status: MarginStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap",
        statusStyles[status],
      )}
    >
      {statusLabels[status]}
    </span>
  );
}

/* ─── Field ────────────────────────────────────────────────────────────── */

export function Field({
  label,
  hint,
  tip,
  children,
  className,
}: {
  label: string;
  hint?: React.ReactNode;
  tip?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 flex items-center gap-1 text-[11.5px] font-medium text-muted">
        <span>{label}</span>
        {tip ? <HelpTip label={`Penjelasan ${label}`} text={tip} /> : null}
      </span>
      {children}
      {hint ? (
        <span className="mt-1.5 block text-[11.5px] leading-4 text-faint">
          {hint}
        </span>
      ) : null}
    </label>
  );
}

/* ─── Section Heading ──────────────────────────────────────────────────── */

export function SectionHeading({
  kicker,
  title,
  description,
  actions,
}: {
  kicker?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {kicker ? <p className="kicker mb-2">{kicker}</p> : null}
        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.03em] text-ink sm:text-[30px]">
          {title}
        </h1>
        {description ? (
          <p className="mt-2 max-w-2xl text-[13px] leading-5 text-muted">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </div>
  );
}

/* ─── Empty State ──────────────────────────────────────────────────────── */

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-3xl border border-dashed border-white/60 bg-white/30 px-6 py-14 text-center backdrop-blur-xl">
      <p className="text-[14px] font-semibold text-ink">{title}</p>
      <p className="mx-auto mt-1.5 max-w-sm text-[12.5px] leading-5 text-muted">
        {description}
      </p>
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}

/* ─── Modal ────────────────────────────────────────────────────────────── */

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}) {
  const [closing, setClosing] = useState(false);

  const handleClose = useCallback(() => {
    setClosing(true);
    window.setTimeout(() => {
      setClosing(false);
      onClose();
    }, 180);
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") handleClose();
    }
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, handleClose]);

  if (!open && !closing) return null;

  const content = (
    <div
      className={cn(
        "fixed inset-0 z-50 flex items-end justify-center bg-ink/30 backdrop-blur-md sm:items-center sm:p-6",
        closing ? "animate-backdrop-out" : "animate-backdrop-in",
      )}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) handleClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          "glass-strong flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl sm:max-h-[86dvh] sm:rounded-3xl",
          wide ? "sm:max-w-3xl" : "sm:max-w-lg",
          closing
            ? "animate-modal-mobile-out sm:animate-modal-out"
            : "animate-modal-mobile-in sm:animate-modal-in",
        )}
      >
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-white/50 px-5 py-4">
          <div>
            <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-ink">
              {title}
            </h2>
            {description ? (
              <p className="mt-0.5 text-[12px] leading-4 text-muted">
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="cursor-pointer shrink-0 rounded-full px-3 py-1.5 text-[11.5px] font-medium text-muted transition-colors hover:bg-white/55 hover:text-ink active:scale-95"
          >
            Tutup
          </button>
        </div>

        {/* Body */}
        <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">
          {children}
        </div>

        {/* Footer */}
        {footer ? (
          <div
            className="flex shrink-0 flex-col-reverse gap-2 border-t border-white/50 bg-white/25 px-5 py-3 sm:flex-row sm:justify-end"
            style={{ paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}
          >
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );

  return typeof document !== "undefined"
    ? createPortal(content, document.body)
    : content;
}

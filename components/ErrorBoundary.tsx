"use client";

import React from "react";

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || "Terjadi kesalahan yang tidak terduga.",
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto my-12 max-w-lg px-4">
          <div className="glass-strong rounded-3xl p-6 text-center">
            <p className="kicker mb-2 text-danger">Gangguan Aplikasi</p>
            <h2 className="text-[18px] font-semibold text-ink">
              Gagal memproses data
            </h2>
            <p className="mt-2 text-[13px] leading-5 text-muted">
              Terjadi kendala saat menyinkronkan data dengan penyimpanan. Silakan
              muat ulang halaman untuk memulihkan sesi Anda.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex h-10 cursor-pointer items-center justify-center rounded-full bg-accent px-5 text-[13px] font-medium text-white shadow-lg shadow-accent/20 transition-colors hover:bg-accent-mid"
            >
              Muat ulang halaman
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

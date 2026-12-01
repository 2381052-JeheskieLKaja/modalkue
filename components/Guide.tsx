"use client";

import type { TabId } from "./Header";
import { Button, Modal } from "./ui";

const STEPS: { tab: TabId; title: string; desc: string; tip?: string }[] = [
  {
    tab: "bahan",
    title: "Atur bahan baku",
    desc: "Buka tab Bahan Baku. Catat harga beli, isi kemasan, dan satuan tiap bahan. ModalKue otomatis menghitung harga per gram, ml, atau pcs.",
    tip: "Contoh: tepung 1 kg Rp 12.000 berarti Rp 12 per gram.",
  },
  {
    tab: "resep",
    title: "Susun resep produk",
    desc: "Masuk ke Resep lalu tekan Tambah resep. Isi nama produk, jumlah hasil jadi, target margin, dan takaran bahan untuk satu kali adonan.",
  },
  {
    tab: "resep",
    title: "Lengkapi biaya tambahan",
    desc: "Di form resep yang sama, isi biaya kemasan per unit serta gas/listrik per adonan supaya HPP mendekati biaya nyata.",
    tip: "Biaya kemasan dikalikan jumlah hasil jadi, bukan per adonan.",
  },
  {
    tab: "ringkasan",
    title: "Periksa ringkasan margin",
    desc: "Buka Ringkasan untuk melihat status Aman, Menipis, atau Kritis. Tekan Terapkan saran agar harga jual memenuhi target margin.",
  },
  {
    tab: "simulasi",
    title: "Simulasikan perubahan harga",
    desc: "Gunakan Simulasi untuk melihat dampak kenaikan harga bahan sebelum Anda menyesuaikan harga jual produk.",
    tip: "Perbarui harga bahan lebih dulu, lalu cek ulang Ringkasan.",
  },
];

export function Guide({
  open,
  onClose,
  onNavigate,
}: {
  open: boolean;
  onClose: () => void;
  onNavigate: (tab: TabId) => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title="Cara memakai ModalKue"
      description="Ikuti lima langkah berikut agar HPP dan margin produk Anda akurat."
      footer={
        <>
          <a
            href="/ModalKue-Panduan-Lengkap.pdf"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 items-center justify-center rounded-full border border-white/70 bg-white/55 px-4 text-[13px] font-medium text-ink shadow-sm transition-colors hover:bg-white/75"
          >
            Buka panduan PDF
          </a>
          <Button variant="ghost" onClick={onClose}>
            Tutup
          </Button>
          <Button variant="primary" onClick={() => onNavigate("bahan")}>
            Mulai dari Bahan Baku
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-2xl border border-accent/15 bg-accent-soft/60 px-4 py-3 backdrop-blur-xl">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.09em] text-accent/70">
            Alur singkat
          </p>
          <p className="mt-1 text-[12.5px] leading-5 text-accent">
            Atur bahan → susun resep → cek margin → simulasikan. Data contoh
            sudah tersedia, jadi Anda bisa langsung mencoba.
          </p>
        </div>

        <ol className="relative">
          {STEPS.map((step, index) => (
            <li
              key={`${step.tab}-${index}`}
              className="relative flex gap-3.5 pb-4 last:pb-0"
            >
              {index < STEPS.length - 1 ? (
                <span
                  aria-hidden
                  className="absolute bottom-1 left-4 top-9 w-px bg-line/80"
                />
              ) : null}
              <span className="relative z-10 grid size-8 shrink-0 place-items-center rounded-full bg-accent text-[12px] font-semibold text-white shadow-sm shadow-accent/25">
                {index + 1}
              </span>
              <div className="min-w-0 pt-0.5">
                <h3 className="text-[13.5px] font-semibold leading-tight text-ink">
                  {step.title}
                </h3>
                <p className="mt-1 text-[12.5px] leading-5 text-muted">
                  {step.desc}
                </p>
                {step.tip ? (
                  <p className="mt-1 text-[11.5px] leading-4 text-faint">
                    {step.tip}
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ol>

        <div className="rounded-2xl border border-white/60 bg-white/40 px-4 py-3 backdrop-blur-xl">
          <p className="text-[11.5px] font-semibold text-ink">
            Penyimpanan cloud &amp; otomatis
          </p>
          <p className="mt-1 text-[12px] leading-5 text-muted">
            Masuk dengan akun Google di pojok kanan atas agar seluruh bahan,
            resep, dan riwayat perhitungan tersimpan permanen di database cloud
            dan bisa dibuka di perangkat lain. Tanpa masuk pun, data tetap
            tersimpan di browser ini. Untuk arsip, unduh laporan PDF atau Excel
            lewat tombol Ekspor laporan di Ringkasan.
          </p>
        </div>
      </div>
    </Modal>
  );
}

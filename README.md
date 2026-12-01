# ModalKue

ModalKue adalah kalkulator HPP dan manajemen resep untuk usaha kue rumahan, snack box, dan katering harian. Aplikasi membantu menghitung biaya produksi per batch dan per unit, memantau margin, serta menentukan harga jual berdasarkan target margin.

Data bahan dan resep disimpan di browser melalui localStorage. Laporan dapat diunduh sebagai PDF atau Excel tanpa mengunggah data resep ke server.

## Fitur

- Manajemen bahan baku dengan kategori Bahan Utama, Kemasan, dan Energi/Operasional.
- Konversi otomatis harga bahan ke satuan dasar seperti gram, mililiter, pcs, tabung, dan menit.
- Manajemen resep dengan hasil jadi, target margin, harga jual, biaya kemasan per unit, dan biaya energi per batch.
- Perhitungan HPP per batch dan per unit, margin aktual, serta saran harga jual.
- Status margin otomatis: Aman, Menipis, dan Kritis.
- Ringkasan usaha dengan total resep, rata-rata margin, produk yang perlu penyesuaian, dan daftar produk berdasarkan tingkat risiko.
- Simulasi kenaikan harga bahan dengan slider, preset telur +20% dan mentega +15%, serta opsi menerapkan perubahan ke data master.
- Sinkronisasi harga pasar harian secara otomatis atau manual.
- Pencocokan nama bahan dari API menggunakan kemiripan nama dan sinonim sederhana.
- Ekspor laporan lengkap ke PDF dan Excel (XLSX).
- Panduan penggunaan singkat di dalam aplikasi.
- Antarmuka responsif untuk desktop dan ponsel.
- Pengaturan ulang data contoh melalui menu navigasi.

## Teknologi

| Bagian | Teknologi |
| --- | --- |
| Framework | Next.js 16.4.6 (App Router, Turbopack) |
| UI | React 19.3.0, Tailwind CSS 4.3.3 |
| Bahasa | TypeScript 5 |
| PDF | jsPDF 4.2.1, jspdf-autotable 5.0.9 |
| Excel | SheetJS xlsx 0.18.5 |
| Package manager | pnpm 10.20.0 |

## Menjalankan Proyek

### Prasyarat

- Node.js 20 atau lebih baru.
- pnpm 10 atau lebih baru.

### Instalasi

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

Buka `http://localhost:3000`.

### Perintah

```bash
pnpm dev                 # menjalankan server pengembangan
pnpm build               # membuat build produksi
pnpm start               # menjalankan hasil build produksi
pnpm lint                # menjalankan ESLint
pnpm exec tsc --noEmit   # pemeriksaan tipe TypeScript
```

## Variabel Lingkungan

Integrasi harga pasar bersifat opsional. Jika tidak dikonfigurasi, aplikasi memakai simulasi harga harian.

| Variabel | Wajib | Default | Keterangan |
| --- | --- | --- | --- |
| `MARKET_PRICES_API_URL` | Tidak | Endpoint Bappenas jika API key diisi | URL sumber harga pasar. |
| `MARKET_PRICES_API_KEY` | Tidak | Kosong | API key untuk sumber harga pasar. |
| `MARKET_PRICES_API_KEY_HEADER` | Tidak | `X-API-KEY` | Nama header untuk mengirim API key. |
| `MARKET_PRICES_API_KEY_PREFIX` | Tidak | `Bearer ` untuk header Authorization | Prefix sebelum API key. |

Jika `MARKET_PRICES_API_KEY` diisi tetapi `MARKET_PRICES_API_URL` kosong, aplikasi memakai endpoint Bappenas:

```text
https://api.bappenas.go.id/api/service/data-pihps/2
```

Endpoint tersebut memerlukan langganan API key dan dapat dilindungi Cloudflare. Jika gagal diakses, aplikasi kembali memakai simulasi harga dan menampilkan pemberitahuan.

Contoh response API yang didukung:

```json
{
  "prices": [
    { "name": "Telur Ayam Ras Segar", "price": 28000, "unit": "kg" },
    { "name": "Gula Pasir", "price": 17500 }
  ]
}
```

Field yang didukung:

- Nama: `name`, `nama`, `ingredient`, `bahan`, `komoditas`, `label`, `title`.
- Harga: `price`, `harga`, `value`, `nilai`, `amount`.
- Satuan: `unit`, `satuan`.
- ID bahan: `ingredientId` atau `id`.

Response juga dapat berupa array langsung, objek dengan properti `prices`, `data`, `items`, `results`, atau `harga`, serta objek datar berisi pasangan nama dan harga.

Jika field `unit` diisi, `price` dianggap harga per unit tersebut, misalnya per kg. Nilai tersebut dikonversi otomatis ke kemasan bahan yang tersimpan. Jika `unit` kosong, `price` dianggap harga total untuk kemasan bahan.

## Alur Penggunaan

1. Buka tab Bahan Baku dan tambahkan bahan yang sering dipakai.
2. Isi nama, kategori, isi kemasan, satuan, dan harga beli.
3. Buka tab Resep dan tambahkan produk.
4. Isi hasil jadi, target margin, harga jual, biaya kemasan per unit, dan biaya energi per batch.
5. Tambahkan takaran bahan ke dalam komposisi resep.
6. Buka tab Ringkasan untuk melihat HPP, margin, status, dan saran harga.
7. Gunakan tombol Terapkan saran jika harga jual perlu disesuaikan.
8. Buka tab Simulasi untuk menguji dampak kenaikan harga bahan.
9. Gunakan tombol Ekspor laporan untuk mengunduh PDF atau Excel.

## Cara Perhitungan

```text
Harga per satuan dasar = harga beli kemasan / isi kemasan dalam satuan dasar

Total biaya bahan = jumlah (takaran bahan x harga per satuan dasar)

HPP per batch = biaya bahan + energi per batch + (kemasan per unit x hasil jadi)

HPP per unit = HPP per batch / hasil jadi

Margin = (harga jual - HPP per unit) / harga jual x 100%

Saran harga = HPP per unit / (1 - target margin)
```

Saran harga dibulatkan ke atas per Rp 500. Target margin dibatasi pada rentang 1% sampai 95%.

Status margin:

- `Aman`: margin memenuhi target dan minimal 15%.
- `Menipis`: harga jual masih menutup HPP, tetapi margin di bawah target atau di bawah 15%.
- `Kritis`: harga jual kosong atau HPP lebih besar dari harga jual.

## Sinkronisasi Harga Pasar

- Sinkronisasi otomatis berjalan sekali sehari ketika sakelar otomatis aktif.
- Tombol Perbarui sekarang menjalankan sinkronisasi manual.
- Route `app/api/market-prices/route.ts` bertindak sebagai proxy ke sumber harga pasar.
- API key hanya disimpan di environment server dan tidak dikirim ke browser.
- Jika API belum dikonfigurasi atau gagal diakses, aplikasi memakai simulasi harga harian.
- Simulasi mengubah harga bahan utama dan energi secara kecil, tanpa mengubah harga kemasan.
- Harga hasil simulasi bukan harga pasar resmi. Verifikasi harga nyata untuk keputusan penting.

## Laporan PDF dan Excel

Laporan dibuat sepenuhnya di browser.

- PDF berisi Ringkasan Usaha, Resep & Margin, Bahan Baku, dan Rincian Komposisi Resep.
- XLSX berisi empat lembar kerja: Ringkasan, Bahan Baku, Resep, dan Komposisi.
- Nama file mengikuti format `ModalKue-Laporan-YYYY-MM-DD.pdf` dan `ModalKue-Laporan-YYYY-MM-DD.xlsx`.
- Laporan tidak disimpan di server dan tidak dikirim ke pihak lain.

Panduan penjelasan lengkap tersedia di `public/ModalKue-Panduan-Lengkap.pdf` atau dapat dibuka melalui `http://localhost:3000/ModalKue-Panduan-Lengkap.pdf`.

## Penyimpanan Data dan Privasi

- Data bahan dan resep disimpan di localStorage dengan key `modalkue:data:v1`.
- Status sinkronisasi harga disimpan di localStorage.
- Tidak ada akun pengguna, database, atau unggahan data resep.
- Data dapat hilang jika cache atau site data browser dibersihkan.
- Ekspor laporan secara rutin sebagai cadangan.
- Data terikat pada browser dan perangkat yang digunakan. Belum ada sinkronisasi antar perangkat.

## Struktur Proyek

```text
app/
  api/market-prices/route.ts   Proxy sumber harga pasar
  layout.tsx                   Metadata dan layout utama
  page.tsx                     Halaman utama
components/
  App.tsx                      Pengatur tab dan layout aplikasi
  Header.tsx                   Navigasi, panduan, dan reset data
  Dashboard.tsx                Ringkasan margin dan ekspor laporan
  Ingredients.tsx              Manajemen bahan dan sinkronisasi harga
  Recipes.tsx                  Daftar resep
  RecipeEditor.tsx             Form tambah dan ubah resep
  Simulation.tsx               Simulasi kenaikan harga
  ReportMenu.tsx               Menu ekspor PDF dan Excel
  Guide.tsx                    Panduan penggunaan
  Toast.tsx                    Notifikasi
  ui.tsx                       Komponen UI dasar
lib/
  calc.ts                      Perhitungan HPP, margin, dan konversi satuan
  format.ts                    Format rupiah, persen, tanggal, dan angka
  prices.ts                    Simulasi harga dan pencocokan data API
  report.ts                    Pembuat laporan PDF dan Excel
  seed.ts                      Data contoh dan penyimpanan awal
  store.tsx                    State aplikasi dan localStorage
  types.ts                     Tipe data aplikasi
public/
  new-logo.png                 Logo aplikasi
  ModalKue-Panduan-Lengkap.pdf Panduan lengkap dalam bentuk PDF
```

## Batasan

- Belum menghitung biaya tenaga kerja, sewa tempat, penyusutan alat, pajak, dan biaya marketing.
- Belum mendukung multi-outlet, multi-pengguna, atau sinkronisasi antar perangkat.
- Pencocokan harga dari API menggunakan pendekatan heuristic sehingga hasilnya perlu diverifikasi.
- Harga pasar dapat berasal dari simulasi jika API belum dikonfigurasi atau gagal diakses.
- Data lokal dapat hilang jika penyimpanan browser dibersihkan.
- Laporan adalah ringkasan operasional, bukan laporan keuangan resmi.
- Belum tersedia test suite otomatis.

## Deployment

Aplikasi dapat dijalankan di Vercel atau server Node.js yang mendukung Next.js.

```bash
pnpm build
pnpm start
```

Pastikan variabel lingkungan harga pasar diatur di platform hosting jika fitur sinkronisasi API ingin digunakan. Aplikasi tidak memerlukan database karena data inti disimpan di browser pengguna.

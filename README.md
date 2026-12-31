<div align="center">

# LaundryOS

**Sistem operasional laundry: pesanan, pelanggan, persediaan, keuangan, dan laporan dalam satu aplikasi.**

[![Rust](https://img.shields.io/badge/Rust-1.99-dea584?logo=rust&logoColor=white)](https://www.rust-lang.org/)
[![laravel-rust](https://img.shields.io/badge/laravel--rust-0.1.4-ff2d20?logo=laravel&logoColor=white)](https://laravel.com/rust)
[![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)](https://react.dev/)
[![Tailwind](https://img.shields.io/badge/Tailwind_CSS-v4-38bdf8?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169e1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![License](https://img.shields.io/badge/License-MIT-16a34a)](LICENSE)

</div>

![Halaman Ringkasan LaundryOS](docs/images/ringkasan.png)

[English](README.en.md) | [Tampilan](#tampilan) | [Fitur](#fitur) | [Memulai](#memulai) | [Alur utama](#alur-utama) | [Arsitektur](#arsitektur) | [Aturan domain](#aturan-domain) | [Batas saat ini](#batas-saat-ini)

Semua gambar di halaman ini diambil dari aplikasi yang berjalan dengan data contoh.

## Tampilan

### Pesanan

Cari pesanan lewat nama, telepon, atau nomornya, lalu saring menurut status, jatuh tempo, dan pembayaran. Status cucian, total, dan jumlah yang sudah dibayar langsung terlihat.

![Daftar pesanan](docs/images/pesanan.png)

Papan Produksi mengelompokkan pesanan per tahap, yang paling mendesak di atas. Satu tombol memindahkannya ke tahap berikutnya.

![Papan produksi per tahap](docs/images/papan-produksi.png)

Dari halaman detail, majukan proses cucian, catat pembayaran, cetak nota, atau kabari pelanggan lewat WhatsApp.

![Detail pesanan dengan riwayat status dan pembayaran](docs/images/detail-pesanan.png)

### Di ponsel

Semua halaman menyesuaikan layar ponsel, dengan menu cepat di bawah. Pelanggan mengecek status cuciannya sendiri di `/lacak`, tanpa login.

![Ringkasan, detail pesanan, dan halaman lacak di ponsel](docs/images/ponsel.png)

### Tema gelap

Tema mengikuti pengaturan perangkat dan bisa diganti dari tombol di kanan atas.

![Ringkasan dengan tema gelap](docs/images/tema-gelap.png)

### Persediaan

Bahan yang stoknya di bawah minimum ditandai dan muncul di peringatan halaman Ringkasan.

![Daftar bahan dan mutasi stok](docs/images/persediaan.png)

### Keuangan dan laporan

Catat pengeluaran, tutup kasir setiap hari, lalu bandingkan penerimaan dengan periode sebelumnya.

![Keuangan dan tutup kasir](docs/images/keuangan.png)

![Laporan per rentang tanggal](docs/images/laporan.png)

## Fitur

| Modul | Yang bisa dilakukan |
| --- | --- |
| **Pesanan** | Terima cucian per kg/pcs/pasang, daftarkan pelanggan baru dan catat uang muka di formulir yang sama, hitung total dengan biaya express/antar dan diskon, beberapa layanan dalam satu pesanan, majukan status satu tahap, catat pembayaran penuh/sebagian, ubah tanggal, biaya, diskon, dan catatan sebelum selesai, batalkan dengan alasan, catat refund, cetak nota 80 mm dengan QR pelacakan, cari dan filter |
| **Papan produksi** | Pesanan aktif per tahap, penanda terlambat, dan tombol ke tahap berikutnya |
| **Belum diambil** | Cucian siap yang belum dijemput, yang paling lama menunggu di atas |
| **Pelanggan** | Data kontak dengan dedup nomor per cabang, ubah data, jumlah yang belum dibayar, riwayat transaksi, impor/ekspor CSV |
| **Layanan** | Katalog harga per satuan, durasi pengerjaan, aktif/nonaktif; harga di-snapshot ke pesanan agar nota lama tidak berubah |
| **Persediaan** | Bahan operasional yang bisa diubah, ledger mutasi (saldo awal, pembelian, pemakaian, penyesuaian), peringatan stok menipis |
| **Resep** | Pemakaian bahan otomatis per layanan dan tahap; stok ditahan bila tidak cukup; resep yang salah bisa dihapus |
| **Keuangan** | Pengeluaran operasional (yang salah catat bisa dihapus pemilik), tutup kasir harian, rekonsiliasi mutasi transfer/QRIS dari CSV |
| **Transfer cabang** | Pindahkan pesanan beserta pembayaran, refund, dan riwayat ke cabang lain |
| **Notifikasi** | Buka WhatsApp dengan pesan status yang sudah terisi, simpan riwayatnya, tandai terkirim |
| **Laporan** | Rentang tanggal ≤366 hari, perbandingan periode sebelumnya, grafik penerimaan, layanan terlaris, pelanggan teratas, refund, rekap lintas cabang |
| **Hak akses** | Pemilik membuka semuanya; kasir mengurus pesanan, pelanggan, dan kas; operator hanya produksi dan stok |
| **Pengaturan** | Profil usaha, zona waktu, tambah dan pindah cabang, peran staf, reset kata sandi staf, ganti kata sandi sendiri |
| **Audit log** | Jejak aksi penting: status pesanan, pemakaian bahan, transfer, impor, rekonsiliasi, backup |
| **Backup** | Ekspor dan pulihkan data operasional cabang dalam JSON (transaksional) |
| **Lisensi Pro** | Verifikasi kode aktivasi `LOS1.…` dengan tanda tangan Ed25519 |
| **Lacak publik** | Halaman `/lacak` untuk pelanggan mengecek status tanpa login, juga lewat tautan langsung di pesan WhatsApp |

## Memulai

### Prasyarat

- Rust stable dan Cargo
- Node.js 22+
- Docker dan Docker Compose (PostgreSQL)

### Instalasi

```bash
git clone https://github.com/sulaksana23/laundry-os.git
cd laundry-os

# 1. Database
docker compose up -d

# 2. Konfigurasi
cp .env.example .env
# isi APP_KEY dengan: openssl rand -base64 32

# 3. Migrasi
cargo run -- migrate --force

# 4. Aset frontend
npm install
npm run build

# 5. Jalankan
cargo run -- serve --port 8002
```

Buka <http://localhost:8002>, lalu daftar akun pemilik baru lewat `/register`.

### Pengembangan

```bash
npm run dev          # server + Vite dev server bersamaan
```

## Perintah umum

| Perintah | Fungsi |
| --- | --- |
| `cargo run -- migrate --force` | Jalankan migrasi |
| `cargo run -- migrate:fresh --force` | Reset database + migrasi ulang |
| `cargo run -- serve --port 8002` | Jalankan server |
| `cargo test --offline --test domain` | Test aturan domain |
| `cargo test --offline --test features` | Test fitur (butuh PostgreSQL) |
| `npm run check` | Cek format dan lint frontend |
| `cargo check` | Cek kompilasi |
| `npx tsc --noEmit` | Cek tipe TypeScript |
| `npm run build` | Build aset Vite |

## Arsitektur

![Arsitektur sistem](docs/flowcharts/arsitektur-sistem.svg)

Modular monolith: satu proses Rust melayani halaman Inertia dan API, dengan PostgreSQL sebagai satu-satunya penyimpanan. Tidak ada layanan terpisah, tidak ada cron, tidak ada gateway pembayaran.

| Lapisan | Tanggung jawab |
| --- | --- |
| `src/routes` | Definisi rute web dan API |
| `src/http/handlers` | Handler per modul: validasi input, cek izin, panggil aksi, kembalikan halaman Inertia |
| `src/http/middleware` | `HandleInertiaRequests` (props bersama), `ensure_active` (akun nonaktif dikeluarkan), `front_desk` dan `owner_only` (hak akses per peran) |
| `src/models` | Model tabel + enum domain (`OrderStatus`, `OrderUnit`, `PaymentMethod`, …) |
| `src/actions` | Logika lintas modul: audit, persediaan (resep), CSV, impor, rekonsiliasi, backup, lisensi |
| `resources/js` | Halaman Inertia + komponen UI |
| `database/migrations` | Migrasi Rust: 23 tabel `laundry_*` + sessions/cache/jobs |

## Alur utama

### Status pesanan

![Alur status pesanan](docs/flowcharts/alur-status-pesanan.svg)

Status hanya maju satu tahap. `completed` dan `cancelled` bersifat terminal: tidak bisa dilanjutkan atau dibatalkan lagi. Setiap perubahan tercatat di riwayat status dan audit log.

### Pemakaian bahan otomatis

![Alur resep persediaan](docs/flowcharts/alur-resep-persediaan.svg)

Resep diatur pemilik per layanan dan tahap. Saat status maju ke tahap yang punya resep, stok dikurangi dan mutasi dicatat dalam satu langkah. Bila salah satu bahan tidak cukup, status tidak berubah.

### Lacak pesanan publik

![Alur lacak publik](docs/flowcharts/alur-lacak-publik.svg)

Halaman `/lacak` tidak butuh login. Pelanggan memasukkan kode pesanan; yang tampil hanya status, waktu tiap tahap, layanan, nama cabang, dan estimasi selesai.

## Teknologi

| Lapisan | Pilihan |
| --- | --- |
| Backend | [`laravel-rust`](https://laravel.com/rust) 0.1.4 (routing, auth sesi, model, migrasi, validasi, Inertia) |
| Frontend | Inertia + React 19 + TypeScript + Vite |
| Styling | Tailwind CSS v4 dengan tema terang dan gelap dari satu set variabel warna |
| Database | PostgreSQL 17 (docker compose) |
| Kriptografi | Ed25519 untuk lisensi, SHA-256 untuk hash berkas impor |
| Test | `cargo test` untuk aturan domain dan alur fitur |

## Struktur proyek

```
laundry-os/
├── src/
│   ├── main.rs              titik masuk + global allocator
│   ├── app.rs               bootstrap: routing, auth, inertia, middleware
│   ├── lib.rs               modul publik
│   ├── models/              model + enum domain
│   ├── http/
│   │   ├── handlers/        handler per modul (orders, customers, services, …)
│   │   └── middleware/      HandleInertiaRequests, ensure_active
│   ├── routes/              web.rs, api.rs
│   ├── actions/             audit, persediaan, csv, impor, rekonsiliasi, backup, lisensi
│   ├── config/              database, cors, services
│   └── testing.rs           helper test
├── database/
│   ├── migrations/          migrasi Rust (23 tabel laundry_* + sessions/cache/jobs)
│   └── seeders/
├── resources/
│   ├── js/                  halaman Inertia, layout, komponen UI, tipe
│   ├── css/app.css          warna tema terang dan gelap
│   └── views/app.html       template Inertia
├── public/
│   └── build/               hasil build Vite
├── docs/
│   ├── images/              tangkapan layar README
│   └── flowcharts/          diagram arsitektur & alur
├── tests/
│   ├── domain.rs            test aturan domain
│   └── features.rs          test fitur lewat HTTP dan database
├── docker-compose.yml       PostgreSQL 17
└── Cargo.toml
```

## Aturan domain

- **Transisi status**: `received → washing → drying → ironing → ready → completed`, dengan `cancelled` sebagai terminal. Hanya maju satu tahap.
- **Total tagihan**: `jumlah × harga snapshot + biaya express + biaya antar − diskon`. Diskon tidak boleh melebihi subtotal ditambah biaya tambahan.
- **Snapshot harga**: pesanan menyimpan `unit_price_snapshot`, `service_name_snapshot`, `unit`, dan `quantity`, sehingga perubahan katalog tidak mengubah nota lama.
- **Status pembayaran**: dihitung dari `paid_amount` terhadap `amount` → `unpaid` / `partial` / `paid`.
- **Ubah pesanan**: memakai harga satuan saat cucian diterima. Jumlah terkunci setelah cucian diproses, dan total tidak boleh lebih kecil dari uang yang sudah dibayar.
- **Refund**: hanya untuk pesanan yang sudah dibatalkan, tidak melebihi saldo pembayaran bersih, wajib alasan 3–300 karakter.
- **Resep persediaan**: jumlah per satuan layanan dibulatkan ke atas ke 0,001 satuan stok; pemakaian dicatat sebagai mutasi dengan `order_id`.
- **Pembulatan berat**: pesanan per kg dibulatkan ke Rupiah terdekat; pcs/pasang menerima jumlah bulat.

## Modul dan rute

| Modul | Rute | Keterangan |
| --- | --- | --- |
| Auth | `/login`, `/register`, `/logout` | sesi + rate limit login |
| Ringkasan | `/` | KPI, tahap produksi, grafik 14 hari, jatuh tempo, stok menipis |
| Pesanan | `/orders`, `/orders/new`, `/orders/{id}`, `/orders/{id}/print` | buat, filter, detail, riwayat status, pembayaran, batal, refund |
| Papan produksi | `/orders/board` | pesanan aktif per tahap |
| Belum diambil | `/orders/pickup` | cucian siap yang belum dijemput |
| Impor/ekspor pesanan | `/orders/import`, `/orders/export` | CSV maks 100 baris, anti-duplikat per hash SHA-256 |
| Pelanggan | `/customers`, `/customers/import`, `/customers/export` | dedup nomor telepon |
| Layanan | `/services` | katalog harga + snapshot |
| Persediaan | `/inventory` | bahan + ledger mutasi |
| Resep | `/recipes` | pemakaian bahan otomatis per layanan & tahap |
| Keuangan | `/finance` | pengeluaran, tutup kasir |
| Rekonsiliasi | `/finance/reconciliation` | impor mutasi CSV, cocokkan/abaikan baris |
| Transfer cabang | `/transfers`, `/orders/{id}/transfer` | pindah pesanan + pembayaran/refund/riwayat |
| Notifikasi | `/orders/{id}/notifications` | catatan WhatsApp |
| Laporan | `/reports` | rentang ≤366 hari, perbandingan periode, per metode, lintas cabang |
| Audit log | `/audit` | jejak aksi penting |
| Backup | `/settings/backup` | ekspor/pulihkan JSON (transaksional) |
| Lisensi Pro | `/license` | verifikasi Ed25519 kode `LOS1.…` |
| Pengaturan | `/settings` | profil usaha, cabang, staf, kata sandi |
| Lacak publik | `/lacak`, `/lacak?nomor=…` | cek status pesanan tanpa login, dibatasi 20 kali per menit |
| Diagnosa | `/diag?token=…` | hanya aktif bila `DIAG_TOKEN` (minimal 16 karakter) diisi |

## Pengujian

```bash
cargo test --offline --test domain
cargo test --offline --test features
```

`features` menjalankan 28 alur lewat HTTP dan PostgreSQL, antara lain pesanan dengan uang muka, refund, isolasi antar usaha, hak akses tiap peran, pemulihan backup, stok desimal, dan halaman lacak. Tiap test memakai database sementara yang dibuat dari `DATABASE_URL`.

`domain` menguji aturan domain: transisi status satu tahap, status terminal, perhitungan total dengan pembulatan, batas diskon, status pembayaran, dan label berbahasa Indonesia.

## Batas saat ini

- **WhatsApp** dibuka dengan pesan yang sudah terisi, tetapi staf yang menekan kirim. Aplikasi tidak bisa tahu apakah pesan sudah sampai.
- **Transfer dan QRIS** dicatat manual, lalu bisa dicocokkan dengan mutasi bank dari CSV. Tidak ada gateway pembayaran.
- **Rekonsiliasi** menampilkan pembayaran dengan nominal dan metode yang sama, tetapi pasangannya tetap dipilih oleh staf.
- **Versi lama** (Next.js) ada di riwayat repo sebelum commit `7284642`.

## Lisensi

[MIT](LICENSE), © 2026 Bali Tech Solution.

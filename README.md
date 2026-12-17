# PociPOS

Sistem Informasi Manajemen Penjualan dan Persediaan untuk operasional single-outlet Es Teh Poci.

- **Production URL:** https://sistem-informasi-esteh-poci.vercel.app
- **Dokumentasi:** [ERD](./docs/ERD.md) | [API](./docs/API.md)

---

## Tech Stack

- **Frontend:** React 18, Vite 6, Tailwind CSS 3, React Router DOM, Axios, Recharts, Lucide React, jsPDF, SheetJS (`xlsx`)
- **Backend:** Node.js, Express 4, JSON Web Token (`jsonwebtoken`), `bcryptjs`, Multer
- **Database:** PostgreSQL (Supabase / lokal), Prisma ORM 6
- **Deployment:** Vercel (SPA + Serverless Function pada region `hnd1`)

---

## Struktur Direktori

```text
.
├── api/
│   └── index.js                # Entrypoint serverless function untuk Vercel
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma       # Skema database Prisma (18 tabel)
│   │   └── seed.js             # Seeder data awal aplikasi
│   ├── src/
│   │   ├── config/             # Konfigurasi environment dan Prisma Client
│   │   ├── controllers/        # Handler request REST API
│   │   ├── middlewares/        # Autentikasi JWT, otorisasi role, upload, dan error handler
│   │   ├── routes/             # Definisi routing /api/*
│   │   ├── services/           # Logika bisnis transaksi dan mutasi stok
│   │   ├── utils/              # Generator nomor transaksi/PO dan activity logger
│   │   ├── app.js              # Konfigurasi aplikasi Express
│   │   └── server.js           # Server HTTP untuk pengembangan lokal
│   ├── .env.example            # Template konfigurasi environment backend
│   └── package.json
├── frontend/
│   ├── public/drinks/          # Aset ilustrasi produk minuman
│   ├── src/
│   │   ├── components/         # Komponen antarmuka reusable dan modal struk
│   │   ├── hooks/              # Context autentikasi dan notifikasi
│   │   ├── layouts/            # Layout utama aplikasi (desktop, tablet, mobile)
│   │   ├── pages/              # Halaman modul aplikasi
│   │   ├── services/           # Konfigurasi Axios client dan interceptor
│   │   ├── utils/              # Utilitas format mata uang, tanggal, dan ekspor dokumen
│   │   ├── index.css           # Token desain CSS dan styling global
│   │   └── pageLoaders.js      # Lazy-loading dan preloading chunk halaman
│   ├── index.html
│   └── package.json
├── database/
│   ├── migrations/             # Skrip DDL SQL awal
│   └── seeders/                # Runner seeder database
├── docs/
│   ├── ERD.md                  # Entity Relationship Diagram
│   └── API.md                  # Spesifikasi endpoint REST API
├── package.json                # Skrip monorepo
└── vercel.json                 # Konfigurasi build, rewrites, dan serverless Vercel
```

---

## Skema Database

Skema PostgreSQL dikelola melalui [`backend/prisma/schema.prisma`](./backend/prisma/schema.prisma) dan terdiri dari 18 tabel:

- **Pengguna & Akses:** `roles`, `users`, `activity_logs`
- **Produk & Resep:** `categories`, `products`, `product_variants`, `ingredients`, `product_recipes`
- **Transaksi Penjualan:** `customers`, `payment_methods`, `transactions`, `transaction_details`, `transaction_payments`
- **Persediaan & Pembelian:** `stock_movements`, `suppliers`, `purchases`, `purchase_details`
- **Pengaturan:** `business_settings`

Proses penyimpanan transaksi penjualan, pengurangan stok bahan baku berdasarkan resep varian produk, serta pencatatan mutasi stok dijalankan dalam satu blok `prisma.$transaction` untuk menjaga konsistensi data. Penomoran transaksi (`TRX-YYYYMMDD-xxxx`) dan pembelian (`PO-YYYYMMDD-xxxx`) menggunakan zona waktu `Asia/Jakarta` (WIB).

---

## Modul Endpoint API

Seluruh endpoint tersedia di bawah prefix `/api` ([`backend/src/routes/index.js`](./backend/src/routes/index.js)):

| Prefix | Cakupan |
|---|---|
| `/api/health` | Pemeriksaan status layanan API |
| `/api/auth` | Login, profil sesi aktif, dan pembaruan kata sandi |
| `/api/dashboard` | Ringkasan penjualan, grafik periode, produk terlaris, dan peringatan stok |
| `/api/products` | Manajemen kategori, produk, varian, dan resep |
| `/api/inventory` | Manajemen bahan baku, stok masuk/keluar, penyesuaian, dan riwayat mutasi |
| `/api/transactions` | Pemrosesan transaksi kasir, riwayat, detail struk, dan pembatalan transaksi |
| `/api/purchases` | Manajemen pemasok, pemesanan pembelian (PO), dan konfirmasi penerimaan |
| `/api/customers` | Data pelanggan dan riwayat transaksi |
| `/api/users` | Manajemen akun pengguna, role, dan log aktivitas |
| `/api/reports` | Data laporan penjualan, produk, estimasi laba kotor, dan persediaan |
| `/api/settings` | Pengaturan profil usaha, struk, dan metode pembayaran |

Dokumentasi parameter dan format respons tersedia di [`docs/API.md`](./docs/API.md).

---

## Instalasi dan Pengembangan Lokal

### 1. Instalasi Dependensi

```powershell
npm run install:all
```

### 2. Konfigurasi Environment

Salin [`backend/.env.example`](./backend/.env.example) menjadi `backend/.env` dan sesuaikan variabel berikut:

```env
PORT=5000
NODE_ENV=development
DATABASE_URL="postgresql://USER:PASSWORD@HOST:PORT/DATABASE?schema=public"
JWT_SECRET="isi_dengan_secret_key_jwt"
JWT_EXPIRES_IN="24h"
FRONTEND_URL="http://localhost:5173"
```

### 3. Sinkronisasi Database dan Seeder

Untuk database PostgreSQL/Supabase eksternal:

```powershell
npm run db:setup
```

Untuk instance PostgreSQL lokal proyek (`.local-pgdata` pada port `5433`):

```powershell
npm run db:start
npm run db:setup
```

### 4. Menjalankan Aplikasi

Jalankan backend dan frontend pada dua terminal terpisah:

```powershell
# Terminal 1 — Backend API (http://localhost:5000)
npm run dev:backend

# Terminal 2 — Frontend Web (http://localhost:5173)
npm run dev:frontend
```

---

## Deployment (Vercel dan Supabase)

Konfigurasi deployment didefinisikan pada [`vercel.json`](./vercel.json):

- **Build Command:** `npm run db:generate && npm run build:frontend`
- **Output Directory:** `frontend/dist`
- **Serverless Entrypoint:** `api/index.js`

Variabel environment yang diperlukan pada pengaturan proyek Vercel:

| Variabel | Keterangan |
|---|---|
| `DATABASE_URL` | Connection string PostgreSQL / Supabase (gunakan URL pooler untuk serverless) |
| `JWT_SECRET` | Secret key untuk penandatanganan token JWT (**wajib** diisi di `production`) |
| `JWT_EXPIRES_IN` | Durasi kedaluwarsa token (contoh: `24h`) |
| `FRONTEND_URL` | URL domain produksi untuk validasi CORS (selain `*.vercel.app` dan `localhost`) |
| `NODE_ENV` | `production` |

> Unggahan gambar produk dan logo usaha melalui API dibatasi pada format raster (`JPG`, `PNG`, `WEBP`) maksimal 4 MB.

---

## Akun Default (Seeder)

Seeder mengisi 4 akun pengguna dengan kata sandi default `password123`:

| Role | Username | Email | Hak Akses |
|---|---|---|---|
| Owner | `owner` | `owner@pocipos.id` | Akses penuh seluruh modul, pembatalan transaksi, manajemen pengguna, dan pengaturan sistem |
| Admin | `admin` | `admin@pocipos.id` | Dashboard, produk, kasir, persediaan, pembelian, pelanggan, karyawan, dan laporan |
| Kasir | `kasir` | `kasir@pocipos.id` | Modul kasir (Tunai/QRIS), pelanggan, riwayat transaksi, dan cetak struk |
| Pengelola Stok | `stok` | `stok@pocipos.id` | Persediaan bahan baku, mutasi stok, pemasok, pembelian, dan laporan persediaan |

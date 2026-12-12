# 🍵 PociPOS v1.1

**Sistem Informasi Manajemen Penjualan dan Persediaan UMKM Es Teh Poci**  
*(Responsive Web Application — Single Outlet)*

[![Live Demo](https://img.shields.io/badge/Live%20App-Vercel-000000?logo=vercel)](https://sistem-informasi-esteh-poci.vercel.app)
[![Backend](https://img.shields.io/badge/API-Express%20%2B%20Prisma-2563EB)](#ringkasan-modul--endpoint-rest-api)
[![Database](https://img.shields.io/badge/Database-PostgreSQL%20%2F%20Supabase-3ECF8E?logo=supabase)](#skema-database-18-tabel)

Aplikasi web full-stack yang dibangun berdasarkan **PRD v1.1** untuk digitalisasi operasional outlet Es Teh Poci — mencakup modul kasir (POS), manajemen produk & resep, pemotongan stok bahan baku otomatis per transaksi, pembelian pemasok (PO), pelanggan, karyawan (RBAC), laporan PDF/Excel, dan pengaturan toko.

- **Production URL:** https://sistem-informasi-esteh-poci.vercel.app
- **Dokumentasi Teknis:** [`docs/PRD.md`](./docs/PRD.md) · [`docs/ERD.md`](./docs/ERD.md) · [`docs/API.md`](./docs/API.md)

---

## 🏗️ Arsitektur & Tech Stack

| Lapisan | Teknologi | Keterangan |
|---|---|---|
| **Frontend** | React 18, Vite 6, Tailwind CSS 3 | SPA responsif, lazy-loaded routes, Recharts, Lucide React, `jspdf` + `jspdf-autotable`, `xlsx` |
| **Backend** | Node.js, Express.js 4, Multer | REST API modular (`backend/src/server.js` untuk lokal, `api/index.js` untuk Vercel Serverless) |
| **Auth & Security** | JWT (`jsonwebtoken`), `bcryptjs` | Autentikasi berbasis token, dukungan *Remember Me* (`localStorage`/`sessionStorage`), & RBAC 4 role |
| **Database & ORM** | PostgreSQL (Supabase / Lokal), Prisma ORM 6 | `prisma.$transaction` atomik, `relationJoins`, `binaryTargets: ["native", "rhel-openssl-3.0.x"]` |
| **Deployment** | Vercel + Supabase | Serverless region `hnd1` (`vercel.json`), rewrite SPA + `/api/*`, cache header aset statis |

---

## 📁 Struktur Direktori Proyek

```text
Sistem Informasi Esteh Poci/
├── api/
│   └── index.js                # Entrypoint Vercel Serverless Function (mengekspor Express app)
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma       # Skema database Prisma (18 model / tabel PostgreSQL)
│   │   └── seed.js             # Seeder role, user demo, bahan baku, produk, varian, & resep
│   ├── src/
│   │   ├── config/             # Konfigurasi Prisma Client & environment
│   │   ├── controllers/        # Handler 10 modul REST API
│   │   ├── middlewares/        # Auth JWT + RBAC, Multer upload, & global error handler
│   │   ├── routes/             # Routing modular (/api/*)
│   │   ├── services/           # Logika bisnis transaksi atomik & kalkulasi resep/stok
│   │   ├── utils/              # Generator nomor TRX/PO & activity logger
│   │   ├── app.js              # Inisialisasi Express, CORS, & middleware
│   │   └── server.js           # HTTP server untuk pengembangan lokal
│   ├── uploads/                # Direktori unggahan gambar produk & logo (lokal)
│   ├── .env.example            # Template environment variable backend
│   └── package.json
├── frontend/
│   ├── public/drinks/          # Aset SVG ilustrasi minuman Es Teh Poci
│   ├── src/
│   │   ├── components/         # Komponen UI reusable & ReceiptModal (struk termal)
│   │   ├── hooks/              # AuthContext (JWT, RBAC, Remember Me) & ToastContext
│   │   ├── layouts/            # MainLayout responsif (Desktop, Tablet, Mobile)
│   │   ├── pages/              # Login, Dashboard, Cashier, Products, Inventory, Transactions, Purchases, Customers, Employees, Reports, Settings
│   │   ├── services/           # Axios client & interceptors
│   │   └── utils/              # Formatter Rupiah/Tanggal & generator ekspor PDF/Excel
│   ├── index.html
│   └── package.json
├── database/
│   ├── migrations/             # Skrip SQL awal (001_initial_schema.sql)
│   └── seeders/                # Runner seeder database
├── docs/
│   ├── PRD.md                  # Ringkasan Product Requirements Document
│   ├── ERD.md                  # Entity Relationship Diagram (Mermaid)
│   └── API.md                  # Spesifikasi endpoint REST API
├── package.json                # Skrip monorepo (install, db, dev, build)
└── vercel.json                 # Konfigurasi build, rewrites, & serverless region Vercel
```

---

## 🗄️ Skema Database (18 Tabel)

Didefinisikan di [`backend/prisma/schema.prisma`](./backend/prisma/schema.prisma):

- **Akses & Pengguna:** `roles`, `users`, `activity_logs`
- **Katalog & Resep:** `categories`, `products`, `product_variants`, `ingredients`, `product_recipes`
- **Penjualan & Pembayaran:** `customers`, `payment_methods`, `transactions`, `transaction_details`, `transaction_payments`
- **Persediaan & Pembelian:** `stock_movements`, `suppliers`, `purchases`, `purchase_details`
- **Pengaturan Toko:** `business_settings`

### Catatan Perilaku Backend & Transaksi
- **Pemotongan Stok Atomik:** Checkout kasir (`POST /api/transactions`) dan pembatalan/void transaksi dijalankan dalam `prisma.$transaction` dengan pengecekan kecukupan bahan baku serta pencatatan otomatis ke `stock_movements`.
- **Resep per Varian:** Pemakaian bahan baku mengikuti komposisi resep produk/varian — termasuk pemakaian `Cup Poci Jumbo 22oz` (`ING-006`) untuk varian Jumbo.
- **Penerimaan Pembelian (PO):** Stok bahan baku hanya bertambah setelah status pembelian dikonfirmasi diterima.

---

## 🔌 Ringkasan Modul & Endpoint REST API

Semua endpoint berada di bawah prefix `/api` (didefinisikan di [`backend/src/routes/index.js`](./backend/src/routes/index.js)):

| Prefix | Modul | Fungsi Utama |
|---|---|---|
| `/api/health` | Healthcheck | Status service & versi API (`1.1.0`) |
| `/api/auth` | Autentikasi | Login username/email, profil sesi, & ganti password |
| `/api/dashboard` | Dashboard | Ringkasan KPI, grafik penjualan, produk terlaris, & stok kritis |
| `/api/products` | Produk & Resep | CRUD kategori, produk, varian, & komposisi resep bahan |
| `/api/inventory` | Persediaan | Master bahan baku, stok masuk/keluar/penyesuaian, & riwayat mutasi |
| `/api/transactions` | Kasir & Riwayat | Checkout POS, detail struk, filter transaksi, & void oleh Owner |
| `/api/purchases` | Pembelian & Pemasok | CRUD pemasok, pembuatan PO, & konfirmasi penerimaan barang |
| `/api/customers` | Pelanggan | Data pelanggan & riwayat pembelian |
| `/api/users` | Karyawan & Akun | Manajemen user, role, aktivasi akun, & activity logs |
| `/api/reports` | Laporan | Rekap penjualan, produk, estimasi HPP/laba kotor, & persediaan |
| `/api/settings` | Pengaturan | Profil usaha, outlet, informasi struk, & metode pembayaran |

Detail request/response tersedia di [`docs/API.md`](./docs/API.md).

---

## 🚀 Menjalankan Secara Lokal

### 1. Instalasi Dependensi
Dari root proyek:
```powershell
npm run install:all
```

### 2. Konfigurasi Environment
Salin [`backend/.env.example`](./backend/.env.example) menjadi `backend/.env`, lalu sesuaikan nilainya:
```env
PORT=5000
NODE_ENV=development
DATABASE_URL="postgresql://USER:PASSWORD@HOST:PORT/DATABASE?schema=public"
JWT_SECRET="ganti_dengan_secret_key_yang_kuat"
JWT_EXPIRES_IN="24h"
FRONTEND_URL="http://localhost:5173"
```
> **Catatan:** Jangan pernah melakukan commit file `.env` ke repository (sudah diabaikan oleh `.gitignore`).

### 3. Setup Database (PostgreSQL / Supabase)
- **Menggunakan Supabase / PostgreSQL eksternal:** Isi `DATABASE_URL` pada `backend/.env`, lalu sinkronkan skema dan seeder:
  ```powershell
  npm run db:setup
  ```
- **Menggunakan PostgreSQL 17 lokal proyek (`.local-pgdata` port `5433`):**
  ```powershell
  npm run db:start
  npm run db:setup
  ```

### 4. Jalankan Server Pengembangan
Buka 2 terminal dari root proyek:

```powershell
# Terminal 1 — Backend API (http://localhost:5000)
npm run dev:backend

# Terminal 2 — Frontend Web (http://localhost:5173)
npm run dev:frontend
```

---

## ☁️ Deployment (Vercel + Supabase)

Proyek ini dikonfigurasi untuk deployment full-stack di Vercel melalui [`vercel.json`](./vercel.json):
- **Build Command:** `npm run db:generate && npm run build:frontend`
- **Output Directory:** `frontend/dist`
- **Serverless Function:** `api/index.js` (mempaketkan `backend/**` di region `hnd1`)
- **Environment Variables pada Vercel Project Settings:**
  - `DATABASE_URL` — Connection string PostgreSQL / Supabase (Transaction Pooler direkomendasikan untuk serverless)
  - `JWT_SECRET` — Secret key JWT produksi
  - `JWT_EXPIRES_IN` — Masa berlaku token (mis. `24h`)
  - `FRONTEND_URL` — Domain produksi Vercel (untuk CORS)
  - `NODE_ENV` — `production`

---

## 🔐 Akun Default Seeder (4 Role Pengguna)

Password default seluruh akun hasil `npm run db:seed`: **`password123`**

| Role | Username | Email | Ringkasan Hak Akses |
|---|---|---|---|
| **Owner** | `owner` | `owner@pocipos.id` | Akses penuh seluruh modul, pembatalan transaksi, manajemen pengguna, laporan keuangan, & pengaturan sistem. |
| **Admin** | `admin` | `admin@pocipos.id` | Dashboard, produk & resep, kasir, persediaan, pembelian & pemasok, pelanggan, karyawan, & laporan operasional. |
| **Kasir** | `kasir` | `kasir@pocipos.id` | Modul Kasir (POS), pilih varian & pembayaran Tunai/QRIS, pelanggan, riwayat transaksi, & cetak ulang struk. |
| **Pengelola Stok** | `stok` | `stok@pocipos.id` | Persediaan bahan baku, stok masuk/keluar/penyesuaian, pemasok, pembelian (PO), & laporan persediaan. |

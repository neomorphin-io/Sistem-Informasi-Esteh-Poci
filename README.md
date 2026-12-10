# 🍵 PociPOS v1.1
**Sistem Informasi Manajemen Penjualan dan Persediaan UMKM Es Teh Poci**  
*(Responsive Web Application — Single Outlet)*

Dibangun berdasarkan spesifikasi **PRD v1.1** menggunakan arsitektur terpisah:
- **Frontend:** React.js 18 + Vite + Tailwind CSS + React Router DOM + Axios + Recharts + Lucide React + jsPDF + SheetJS (XLSX)
- **Backend:** Node.js + Express.js + JWT Authentication + Role-Based Access Control (RBAC) + Multer
- **Database:** PostgreSQL + Prisma ORM (dengan transaksi atomik `prisma.$transaction`)

---

## 📁 Struktur Direktori Proyek

```text
Sistem Informasi Esteh Poci/
├── frontend/             # Aplikasi klien React + Vite + Tailwind CSS
│   ├── public/drinks/    # Ilustrasi vektor produk minuman Es Teh Poci
│   └── src/
│       ├── components/   # Komponen UI reusable & Struk Termal (ReceiptModal)
│       ├── hooks/        # AuthContext (JWT + RBAC) & Toast Notification
│       ├── layouts/      # MainLayout responsif (Desktop, Tablet, Mobile)
│       ├── pages/        # Login, Dashboard, Cashier, Products, Inventory, Transactions, Purchases, Customers, Employees, Reports, Settings
│       ├── services/     # Axios HTTP Client & Interceptors
│       └── utils/        # Formatter Rupiah/Tanggal & Ekspor PDF/Excel
├── backend/              # Server REST API Express.js + Prisma ORM
│   ├── prisma/           # schema.prisma (18 tabel) & seed.js
│   ├── uploads/          # Penyimpanan unggahan foto produk & logo usaha
│   └── src/
│       ├── config/       # Prisma client & environment loader
│       ├── controllers/  # Logika endpoint 10 modul operasional
│       ├── middlewares/  # JWT Auth, RBAC 4 Role, Multer Upload, Error Handler
│       ├── routes/       # Definisi endpoint REST API
│       ├── services/     # Transaksi penjualan & pengurangan resep atomik
│       └── utils/        # Generator kode unik TRX/PO & Activity Logger
├── database/
│   ├── migrations/       # Skrip DDL SQL PostgreSQL (001_initial_schema.sql)
│   └── seeders/          # Runner seeder data awal Es Teh Poci
└── docs/
    ├── PRD.md            # Ringkasan Product Requirements Document
    ├── ERD.md            # Diagram Relasi Entitas (Mermaid ERD)
    └── API.md            # Dokumentasi Endpoint REST API
```

---

## 🚀 Cara Menjalankan Aplikasi Secara Lokal

### 1. Database PostgreSQL Lokal (`localhost:5433`)
Instance PostgreSQL 17 lokal proyek tersimpan pada folder `.local-pgdata` (otomatis diabaikan oleh `.gitignore` sehingga tidak naik ke GitHub) dan terhubung melalui [`backend/.env`](./backend/.env):

```env
PORT=5000
NODE_ENV=development
DATABASE_URL="postgresql://pocipos@localhost:5433/pocipos_db?schema=public"
JWT_SECRET="pocipos_esteh_poci_super_secret_jwt_key_2026"
JWT_EXPIRES_IN="24h"
FRONTEND_URL="http://localhost:5173"
```

Jika komputer baru dinyalakan ulang, jalankan PostgreSQL lokal dengan perintah:
```powershell
npm run db:start
```
*(Anda juga bebas mengganti `DATABASE_URL` di `backend/.env` ke server PostgreSQL eksternal/cloud kapan saja, lalu jalankan `npm run db:setup`).*

### 2. Sinkronisasi Skema Database & Seeder Data Es Teh Poci
Dari root folder proyek, jalankan:

```powershell
npm run db:setup
```

### 3. Jalankan Server Backend & Frontend
Buka **2 terminal**:

**Terminal 1 — Backend API (`http://localhost:5000`):**
```powershell
npm run dev:backend
```

**Terminal 2 — Frontend Web (`http://localhost:5173`):**
```powershell
npm run dev:frontend
```

Buka browser di **`http://localhost:5173`**.

---

## 🔐 Akun Default Seeder (4 Role Pengguna)

Seluruh akun demo menggunakan password: **`password123`**

| Peran (Role) | Username | Email | Hak Akses Utama |
|---|---|---|---|
| **Owner** | `owner` | `owner@pocipos.id` | Akses penuh seluruh modul, pembatalan transaksi, manajemen pengguna, laporan keuangan, & pengaturan sistem. |
| **Admin** | `admin` | `admin@pocipos.id` | Dashboard, produk & resep, kasir, persediaan, pembelian & pemasok, pelanggan, karyawan, & laporan operasional. |
| **Kasir** | `kasir` | `kasir@pocipos.id` | Modul Kasir (POS), pilih varian & pembayaran Tunai/QRIS, pelanggan, riwayat transaksi, & cetak struk. |
| **Pengelola Stok** | `stok` | `stok@pocipos.id` | Persediaan bahan baku, stok masuk/keluar/penyesuaian, pemasok, pembelian (PO), & laporan persediaan. |

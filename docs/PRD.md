# PRODUCT REQUIREMENTS DOCUMENT (PRD) — POCIPOS v1.1
## Sistem Informasi Manajemen Penjualan dan Persediaan UMKM Es Teh Poci

- **Versi:** 1.1
- **Platform:** Responsive Web Application (Desktop, Tablet, Mobile)
- **Model Bisnis:** Single Outlet (Satu Outlet)
- **Stack Teknologi:** React.js + Vite + Tailwind CSS + Recharts + Lucide React | Node.js + Express.js + JWT | Prisma ORM + PostgreSQL

## Ringkasan Modul Utama
1. **Autentikasi & RBAC 4 Peran**: Owner, Admin, Kasir, dan Pengelola Stok (divalidasi pada Frontend & Backend).
2. **Dashboard Operasional**: Kartu KPI penjualan, transaksi, produk terjual, estimasi laba kotor, grafik tren penjualan, donut chart kategori, produk terlaris, peringatan stok minimum, dan transaksi terbaru.
3. **Manajemen Produk, Kategori, Varian & Resep**: CRUD produk & kategori, unggah gambar, HPP & harga jual, varian ukuran, komposisi resep bahan baku, dan proteksi penghapusan produk historis.
4. **Kasir & Pemesanan (POS)**: Katalog visual cepat, pencarian & filter kategori, pilih varian & catatan, pelanggan opsional, pembayaran Tunai & QRIS manual, validasi kecukupan stok bahan baku, pengurangan stok otomatis secara atomik, dan cetak struk termal.
5. **Manajemen Persediaan Bahan Baku**: Pemantauan stok aktual, satuan, batas minimum, grafik visual status stok, pencatatan stok masuk/keluar/penyesuaian, dan log pergerakan stok.
6. **Riwayat Transaksi**: Pencarian & multi-filter, detail struk & cetak ulang, serta pembatalan/koreksi transaksi dengan alasan tercatat oleh Owner/Admin.
7. **Manajemen Pemasok & Pembelian (PO)**: CRUD pemasok dan pesanan pembelian bahan baku; stok otomatis bertambah saat barang dikonfirmasi diterima.
8. **Manajemen Pelanggan**: Direktori pelanggan beserta ringkasan total belanja dan riwayat transaksi pelanggan.
9. **Manajemen Karyawan & Pengguna**: Pengelolaan akun karyawan, role, aktivasi/nonaktif akun, reset password, dan log aktivitas.
10. **Laporan & Ekspor**: Laporan Penjualan, Produk, Keuangan (HPP & Laba Kotor), dan Persediaan dengan ekspor ke **PDF** dan **Excel (.xlsx)**.
11. **Pengaturan Sistem**: Profil usaha, logo, informasi outlet, kustomisasi struk, metode pembayaran, dan pengaturan akun.

# DOKUMENTASI REST API — POCIPOS

Base URL Default: `http://localhost:5000/api`  
Autentikasi: Header `Authorization: Bearer <JWT_TOKEN>`

## 1. Autentikasi (`/api/auth`)
| Method | Endpoint | Role | Deskripsi |
|---|---|---|---|
| `POST` | `/auth/login` | Publik | Login menggunakan `identifier` (username/email) dan `password`. |
| `GET` | `/auth/me` | Semua | Mengambil profil pengguna aktif & pengaturan outlet. |
| `POST` | `/auth/logout` | Semua | Mencatat aktivitas logout pengguna. |
| `PUT` | `/auth/profile` | Semua | Memperbarui profil atau mengganti password akun sendiri. |

## 2. Dashboard (`/api/dashboard`)
| Method | Endpoint | Role | Deskripsi |
|---|---|---|---|
| `GET` | `/dashboard?period=daily\|weekly\|monthly&startDate=&endDate=` | Owner, Admin | Mengambil KPI penjualan, tren pendapatan, kategori, produk terlaris, stok kritis, dan transaksi terbaru. |

## 3. Produk, Kategori & Resep (`/api/products`)
| Method | Endpoint | Role | Deskripsi |
|---|---|---|---|
| `GET` | `/products/categories` | Semua | Daftar kategori produk beserta jumlah produk aktif. |
| `POST` | `/products/categories` | Owner, Admin | Menambahkan kategori baru. |
| `PUT` | `/products/categories/:id` | Owner, Admin | Mengubah kategori. |
| `DELETE` | `/products/categories/:id` | Owner, Admin | Menghapus kategori yang belum digunakan produk. |
| `GET` | `/products` | Semua | Daftar produk lengkap dengan varian, resep, dan estimasi porsi tersedia. |
| `POST` | `/products` | Owner, Admin | Menambah produk baru (`multipart/form-data` atau JSON) beserta varian & resep. |
| `PUT` | `/products/:id` | Owner, Admin | Mengubah data produk, status ketersediaan, arsip, varian, dan gambar. |
| `PUT` | `/products/:id/recipes` | Owner, Admin | Menyimpan komposisi bahan baku (resep) produk. |
| `DELETE` | `/products/:id` | Owner, Admin | Menghapus produk yang belum pernah digunakan pada transaksi. |

## 4. Kasir & Transaksi (`/api/transactions`)
| Method | Endpoint | Role | Deskripsi |
|---|---|---|---|
| `POST` | `/transactions/check-stock` | Owner, Admin, Kasir | Memeriksa kecukupan bahan baku keranjang sebelum pembayaran. |
| `POST` | `/transactions` | Owner, Admin, Kasir | Menyimpan transaksi penjualan & mengurangi stok bahan baku secara atomik (`prisma.$transaction`). |
| `GET` | `/transactions` | Owner, Admin, Kasir | Riwayat transaksi dengan filter nomor, tanggal, kasir, metode bayar, dan status. |
| `GET` | `/transactions/:id` | Owner, Admin, Kasir | Detail transaksi lengkap untuk tampilan & cetak ulang struk. |
| `POST` | `/transactions/:id/cancel` | Owner, Admin | Membatalkan transaksi dengan alasan wajib & opsi pengembalian stok. |

## 5. Persediaan Bahan Baku (`/api/inventory`)
| Method | Endpoint | Role | Deskripsi |
|---|---|---|---|
| `GET` | `/inventory/ingredients` | Owner, Admin, Pengelola Stok | Daftar bahan baku, stok aktual, batas minimum, nilai persediaan, dan status. |
| `POST` | `/inventory/ingredients` | Owner, Admin, Pengelola Stok | Menambah bahan baku baru. |
| `PUT` | `/inventory/ingredients/:id` | Owner, Admin, Pengelola Stok | Mengubah informasi & batas minimum bahan baku. |
| `DELETE` | `/inventory/ingredients/:id` | Owner, Admin | Menghapus bahan baku yang belum dipakai resep/pembelian. |
| `GET` | `/inventory/movements` | Owner, Admin, Pengelola Stok | Riwayat pergerakan stok masuk, keluar, penjualan, pembelian, dan penyesuaian. |
| `POST` | `/inventory/movements` | Owner, Admin, Pengelola Stok | Mencatat stok masuk (`IN`), keluar (`OUT`), atau penyesuaian (`ADJUSTMENT`). |

## 6. Pemasok & Pembelian (`/api/purchases`)
| Method | Endpoint | Role | Deskripsi |
|---|---|---|---|
| `GET` | `/purchases/suppliers` | Owner, Admin, Pengelola Stok | Daftar pemasok & total riwayat pembelian. |
| `POST` | `/purchases/suppliers` | Owner, Admin, Pengelola Stok | Menambahkan pemasok baru. |
| `PUT` | `/purchases/suppliers/:id` | Owner, Admin, Pengelola Stok | Mengubah informasi pemasok. |
| `DELETE` | `/purchases/suppliers/:id` | Owner, Admin, Pengelola Stok | Menghapus pemasok tanpa riwayat pembelian. |
| `GET` | `/purchases` | Owner, Admin, Pengelola Stok | Daftar Purchase Order (PO) bahan baku & ringkasan status. |
| `POST` | `/purchases` | Owner, Admin, Pengelola Stok | Membuat catatan pembelian bahan baku baru. |
| `POST` | `/purchases/:id/receive` | Owner, Admin, Pengelola Stok | Mengonfirmasi penerimaan barang & menambah stok bahan baku secara atomik. |
| `POST` | `/purchases/:id/cancel` | Owner, Admin, Pengelola Stok | Membatalkan PO berstatus menunggu. |

## 7. Pelanggan (`/api/customers`)
| Method | Endpoint | Role | Deskripsi |
|---|---|---|---|
| `GET` | `/customers` | Owner, Admin, Kasir | Daftar pelanggan beserta jumlah transaksi & total belanja. |
| `GET` | `/customers/:id` | Owner, Admin, Kasir | Detail pelanggan & riwayat transaksi pembeliannya. |
| `POST` | `/customers` | Owner, Admin, Kasir | Menambah pelanggan baru. |
| `PUT` | `/customers/:id` | Owner, Admin, Kasir | Mengubah data pelanggan. |

## 8. Karyawan & Pengguna (`/api/users`)
| Method | Endpoint | Role | Deskripsi |
|---|---|---|---|
| `GET` | `/users/roles` | Owner, Admin | Daftar role sistem. |
| `GET` | `/users` | Owner, Admin | Daftar akun karyawan & status aktif. |
| `POST` | `/users` | Owner, Admin | Membuat akun pengguna baru. |
| `PUT` | `/users/:id` | Owner, Admin | Mengubah data, role, status aktif/nonaktif, atau reset password pengguna. |
| `GET` | `/users/activity-logs` | Owner, Admin | Melihat log aktivitas operasional pengguna. |

## 9. Laporan (`/api/reports`) & Pengaturan (`/api/settings`)
| Method | Endpoint | Role | Deskripsi |
|---|---|---|---|
| `GET` | `/reports?startDate=&endDate=` | Owner, Admin, Pengelola Stok | Laporan Penjualan, Produk, Keuangan (HPP & Laba Kotor), dan Persediaan. |
| `GET` | `/settings` | Semua | Mengambil profil usaha, struk, dan metode pembayaran aktif. |
| `PUT` | `/settings` | Owner | Memperbarui pengaturan usaha, logo, struk, metode pembayaran, & batas stok. |

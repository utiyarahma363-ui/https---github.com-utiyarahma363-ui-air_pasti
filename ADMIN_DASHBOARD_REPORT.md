# AIR PASTI - Laporan Dashboard Admin

Tanggal: 2026-12-04

## Implementasi Utama

- Dashboard admin menjadi dashboard terpisah untuk role `admin`.
- Login admin mengarahkan ke `/admin/dashboard`.
- Pengguna tanpa sesi yang membuka URL dashboard diarahkan ke halaman publik dan diminta login.
- Pengguna yang membuka dashboard role lain melihat halaman akses ditolak; dashboard role lain tidak dirender.
- Endpoint admin dilindungi JWT dan middleware role `admin`.
- Layout memiliki sidebar, header, kartu statistik, grafik ringkas, tabel, filter, notifikasi, dan empty state.

## API yang Ditambahkan

- `GET /api/admin/overview`
- `GET /api/admin/users`
- `PATCH /api/admin/users/:id/status`

API yang sudah tersedia dan dipertahankan:
- `GET /api/admin/analytics`
- `GET /api/admin/pending-depots`
- `PATCH /api/admin/verify-depot/:id`
- `PATCH /api/admin/verify-payment/:id`
- `GET /api/admin/all-orders`

## Data Aktual

Endpoint `/api/admin/overview` mengambil:
- Total pengguna, pembeli, penjual, kurir, depot, produk aktif.
- Jumlah pesanan, pesanan menunggu, pesanan selesai, pembayaran, laporan warga.
- Pendapatan lunas, ongkir lunas, dan diskon lunas.
- Penjualan 30 hari terakhir.
- Produk terlaris.
- Depot dengan penjualan tertinggi.
- Pesanan terbaru.

## Fitur Frontend

- Sidebar desktop dan mobile.
- Navigasi Dashboard, Analitik, Pengguna, Penjual, Kurir, Verifikasi, Produk, Pesanan, Pengiriman, Rekrutmen, Peta, Kualitas, Krisis, Notifikasi, Log, dan Pengaturan.
- Kartu ringkasan aktual.
- Tabel pengguna dengan pencarian dan filter role.
- Aktivasi/nonaktivasi akun.
- Proteksi tombol perubahan akun admin.
- Halaman verifikasi depot dan kurir yang sudah tersedia pada dashboard lama.

## Pengujian

- Frontend production build berhasil.
- Backend 32/32 API test berhasil.
- Integrasi 7 alur utama berhasil.
- `/api/admin/overview` berhasil untuk admin.
- `/api/admin/users` berhasil untuk admin.
- Pembeli mendapatkan 403 dari `/api/admin/overview`.
- Login admin mengarahkan ke URL `/admin/dashboard`.

## Belum Selesai

- React Router URL routes untuk setiap submenu belum dipisahkan.
- Submenu operasional selain ringkasan/pengguna belum memiliki halaman tabel khusus.
- Grafik memakai visualisasi ringkas tanpa library chart.
- Export laporan, notifikasi database, log aktivitas UI, dan pengaturan marketplace perlu implementasi lanjutan.

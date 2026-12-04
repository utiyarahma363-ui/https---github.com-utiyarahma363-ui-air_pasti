# AIR PASTI - Laporan Audit Awal

Tanggal audit: 2026-12-03

## Lingkup Pemeriksaan

File dan area yang diperiksa:
- `frontend/src/App.jsx`, `frontend/src/api.js`, `frontend/src/main.jsx`
- `frontend/package.json`, `frontend/vite.config.js`, `frontend/tailwind.config.js`
- `backend/server.js`, `backend/config/db.js`
- `backend/routes/auth.js`, `backend/routes/app.js`, `backend/routes/orders.js`
- `backend/routes/admin.js`, `backend/routes/marketplace.js`, `backend/routes/geospatial.js`
- `backend/routes/shipping.js`
- `backend/tests/api.test.js`, `backend/tests/app.test.js`
- `air_pasti.sql`, `README.md`, `planning.md`, `issue.md`
- `start-air-pasti.bat`, `index.php`

## Hasil Pengujian Saat Ini

Frontend:
- `npm run build` berhasil.
- Tidak ditemukan error import/build pada Vite.

Backend:
- Suite `npm test` berhasil.
- Hasil terukur: 32 dari 32 skenario API lulus.
- Integrasi pembeli/penjual/admin lulus untuk produk, alamat, checkout COD, penerimaan pesanan, ulasan, retur, chat, voucher, POS, dan laporan.
- Koneksi aktif ke MySQL `air_pasti`, bukan memori; pengujian tidak bergantung pada fallback.

## Critical

1. **Otorisasi unggah/hasil uji kualitas tidak lengkap pada endpoint legacy**
   - `POST /api/marketplace/depot/:id/quality-test` hanya menggunakan `verifyToken`.
   - Pembeli atau pengguna lain dapat mencoba mengubah data uji milik depot.
   - Lokasi: `backend/routes/marketplace.js`.

2. **Endpoint pesanan legacy tidak dibatasi role pembeli**
   - `POST /api/orders` hanya menggunakan `verifyToken` dan dapat digunakan oleh penjual/admin.
   - Lokasi: `backend/routes/orders.js`.

3. **Pesanan legacy tidak atomik**
   - Harga, stok, dan pengurangan stok tidak diproses dalam satu transaction.
   - Kode pesanan acak dapat menyebabkan konflik meskipun skema memiliki transaksi unik.
   - Lokasi: `backend/routes/orders.js`.

4. **Validasi isi upload bukti belum memeriksa magic bytes**
   - Multer saat ini hanya memeriksa MIME yang dikirim klien.
   - Lokasi: `backend/routes/orders.js`.

## High

1. **Bukti pembayaran tidak disajikan oleh backend**
   - Directory pembayaran dibuat, tetapi tidak ada route `express.static` untuk `/uploads/payments`.
   - Lokasi: `backend/server.js`, `backend/routes/orders.js`.

2. **Navigasi frontend belum menggunakan React Router**
   - Halaman dipilih melalui state `page` sehingga URL/riwayat browser tidak memiliki route terpisah.
   - Lokasi: `frontend/src/App.jsx`.

3. **Keranjang belum memiliki model/sistem tersendiri**
   - Checkout langsung memilih satu produk; belum ada tabel/data keranjang dan ringkasan multi-produk.

4. **Langganan dan jadwal otomatis belum lengkap**
   - Tabel legacy `langganan` dan `pengiriman` tersedia, tetapi UI belum menyediakan jeda, lanjutkan, berhenti, dan riwayat pengiriman yang terintegrasi.

5. **Notifikasi internal, audit log, profil pengguna, lupa password, dan pencairan belum lengkap sebagai fitur ujung-ke-ujung**
   - Tabel notifikasi/audit log cart belum tersedia pada skema utama.

6. **Beberapa endpoint legacy membuat atau mengubah data lain-lain tanpa aturan kepemilikan yang konsisten**
   - Perlu audit route demi route sebelum integrasi menu dashboard lengkap.

## Medium

1. **Peta belum memiliki filter lengkap**
   - Tidak ada filter kecamatan/tingkat krisis pada UI, pencarian lokasi terdekat, fullscreen, atau geolocation eksplisit.

2. **Skeleton loading dan toast belum konsisten**
   - Frontend masih menggunakan notifikasi bar serta kondisi loading lokal.

3. **Halaman publik belum memiliki landing-page lengkap**
   - Saat ini beranda adalah peta; bagian cara kerja, FAQ, keunggulan, dan depot terverifikasi perlu dipisahkan/ditata.

4. **Akses data pribadi perlu ditinjau lebih lanjut**
   - Beberapa route publik mengembalikan nomor telepon/email depot dan endpoint laporan mengembalikan identitas pelapor.
   - Tinjau kebijakan data publik sebelum deployment.

5. **Jelajahi depot/detail depot belum terimplementasi sebagai halaman terpisah**
   - Detail marketplace saat ini berfokus pada detail produk.

## Low

1. Nama aplikasi dalam endpoint status masih menyebut "Shopee-Style Architecture".
2. Dokumentasi arsitektur masih menyebut teknologi lama (Bun/Drizzle) yang tidak sesuai stack aktual.
3. Perlu pembaruan perintah dan dokumentasi API agar konsisten dengan package Node/Vite/Express.

## Fitur yang Sudah Terintegrasi dan Teruji

- Registrasi/login/OTP captcha internal, JWT, RBAC dasar.
- Password bcrypt.
- Peta Leaflet dengan titik krisis, sumber air, dan depot.
- Katalog produk dari MySQL.
- Wishlist dan chat dasar.
- Alamat pembeli.
- Checkout marketplace modern.
- Voucher.
- POS penjual.
- Pesanan, ulasan, retur, dan penerimaan pesanan.
- Dashboard pembeli, penjual, dan admin.
- Verifikasi depot/pembayaran.
- Laporan penjualan dasar.
- Uji kualitas, ongkir Haversine, pencarian depot terdekat.

## Fitur Tampilan atau Belum Lengkap

- Keranjang multi-produk belum nyata.
- Langganan jadwal otomatis dan pengiriman berulang belum lengkap.
- Lupa password, edit profil/password/foto profil belum tersedia.
- React Router dan route berbasis URL belum tersedia.
- Notifikasi database dan audit log belum tersedia.
- Pencairan dana dan rekening penjual belum tersedia sebagai alur lengkap.
- Manajemen pengguna/admin belum lengkap.
- Export PDF/Excel, heatmap, dan laporan lanjutan belum tersedia.

## Prioritas Pengerjaan

1. ~~Perbaiki otorisasi quality-test dan endpoint pesanan legacy.~~ Selesai pada tahap fondasi.
2. ~~Buat pesanan legacy atomik dengan pengecekan stok dan transaksi database.~~ Selesai pada tahap fondasi.
3. ~~Amankan upload bukti dengan magic bytes dan route akses privat/terotorisasi.~~ Selesai pada tahap fondasi.
4. Tambahkan tabel migrasi untuk keranjang, notifikasi, dan audit log.
5. Tambahkan React Router dan pemisahan halaman.
6. Lengkapi profil, wishlist, depot, langganan, riwayat pembayaran, dan dashboard per role.
7. Perluas indeks, pagination, validasi koordinat, dan mekanisme pelaporan.
8. Tambahkan pengujian keamanan, route, dan skenario end-to-end.

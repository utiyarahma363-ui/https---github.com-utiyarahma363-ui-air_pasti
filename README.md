# AIR PASTI

Marketplace air bersih dan peta informasi krisis air untuk Pulau Bangka. Antarmuka React/Tailwind dan API Express/MySQL dijalankan sebagai dua proses terpisah.

## Persiapan database

1. Pastikan MySQL 8 tersedia.
2. Impor `air_pasti.sql` melalui phpMyAdmin atau MySQL CLI. File tersebut membuat/menggunakan database `air_pasti`, mempertahankan tabel lama, dan menambahkan tabel marketplace serta kolom migrasi yang dibutuhkan API.
3. Buat akun admin awal secara aman dengan langkah berikut. Akun admin tidak dapat didaftarkan dari halaman publik.

```powershell
Copy-Item .\backend\.env.example .\backend\.env
```

Ubah `backend/.env`, isi `JWT_SECRET` dengan nilai acak minimal 32 karakter, lalu sesuaikan kredensial MySQL. Contoh membuat secret:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Setelah tabel dibuat, siapkan akun admin di PowerShell:

```powershell
$env:ADMIN_NAME="Administrator"
$env:ADMIN_PHONE="08xxxxxxxxxx"
$env:ADMIN_EMAIL="admin@domain-anda.id"
$env:ADMIN_PASSWORD="gunakan-password-kuat-minimal-12-karakter"
Set-Location .\backend
npm run create-admin
```

Jangan gunakan kembali kredensial contoh lama. Password disimpan sebagai hash bcrypt; bukan teks asli dan bukan enkripsi yang dapat dibalik.

## Menjalankan aplikasi

Terminal pertama — API:

```powershell
Set-Location .\backend
npm install
npm run dev
```

Terminal kedua — web React:

```powershell
Set-Location .\frontend
npm install
npm run dev
```

Buka URL Vite yang ditampilkan (umumnya `http://localhost:5173`). API berjalan di `http://localhost:3000`; `FRONTEND_URL` pada `backend/.env` harus sesuai origin frontend.

## Fitur saat ini

- Peta Leaflet titik krisis, sumber air, dan depot; laporan krisis dicatat ke MySQL.
- Akun pembeli, penjual, dan admin dengan captcha, bcrypt, JWT, serta pembatasan akses berdasarkan role.
- Katalog penjual, stok, pencarian/filter, wishlist, chat, checkout, voucher, alamat, ongkir berdasarkan jarak/radius depot, unggah bukti pembayaran, dan riwayat pembeli.
- POS depot mencatat pelanggan/transaksi dan mengurangi stok secara transaksional.
- Dashboard penjual dan admin; analitik penjualan, pesanan, pembeli, produk terlaris, top seller, verifikasi depot/pembayaran, serta pengajuan retur.
- Ongkir menggunakan konfigurasi internal `shipping_services` dan perhitungan jarak Haversine. Integrasi provider kurir eksternal belum dikonfigurasi karena belum ada provider/API key yang ditentukan.

Data lokasi dan hasil kualitas air merupakan informasi operasional; perbarui dan verifikasi melalui sumber resmi sebelum dipakai sebagai klaim kesehatan.

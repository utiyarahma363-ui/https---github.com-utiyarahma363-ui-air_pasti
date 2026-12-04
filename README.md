# AIR PASTI

Marketplace air bersih dan peta informasi krisis air untuk Pulau Bangka. Antarmuka React/Tailwind dan API Express/MySQL dijalankan sebagai dua proses terpisah.

## Persiapan database

1. Pastikan MySQL 8 tersedia.
2. Impor `air_pasti.sql` melalui phpMyAdmin atau MySQL CLI. File tersebut membuat/menggunakan database `air_pasti`, mempertahankan tabel lama, dan menambahkan tabel marketplace serta kolom migrasi yang dibutuhkan API.
3. Siapkan konfigurasi backend:

```powershell
Copy-Item .\backend\.env.example .\backend\.env
```

Ubah `backend/.env`, isi `JWT_SECRET` dengan nilai acak minimal 32 karakter, lalu sesuaikan kredensial MySQL. Contoh membuat secret:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Untuk melindungi registrasi dan login produksi, buat widget Cloudflare Turnstile melalui [Cloudflare Dashboard](https://dash.cloudflare.com/?to=/:account/turnstile), daftarkan hostname yang digunakan, lalu isi `TURNSTILE_SITE_KEY` dan `TURNSTILE_SECRET_KEY` pada `backend/.env`. Site key dikirim ke browser oleh endpoint CAPTCHA; secret key hanya digunakan backend. `TURNSTILE_EXPECTED_HOSTNAMES` opsional dan membatasi hostname yang diterima, dipisahkan dengan koma. Jangan commit file `.env` atau secret key. Saat `NODE_ENV=production`, aplikasi menolak login/registrasi apabila Turnstile belum lengkap; mode lokal tanpa key tetap memakai tantangan matematika development.

4. Jalankan migrasi tambahan untuk profil kurir dan log aktivitas admin:

```powershell
Set-Location .\backend
npm run migrate:courier
npm run migrate:admin-activity
```

5. Buat akun admin awal secara aman. Akun admin tidak dapat didaftarkan dari halaman publik. Setelah tabel dibuat, siapkan akun admin di PowerShell:

```powershell
$env:ADMIN_NAME="Administrator"
$env:ADMIN_PHONE="08xxxxxxxxxx"
$env:ADMIN_EMAIL="admin@domain-anda.id"
$env:ADMIN_PASSWORD="gunakan-password-kuat-minimal-12-karakter"
Set-Location .\backend
npm run create-admin
```

Jangan gunakan kembali kredensial contoh lama. Password disimpan sebagai hash bcrypt; bukan teks asli dan bukan enkripsi yang dapat dibalik.

## Data demo lokal

Seed berikut menambahkan akun admin, mitra, dan pembeli Rahma Utiya; enam produk contoh (galon, paket langganan, air kemasan, sumur bor, filter); depot, dua alamat, transaksi online dan POS, voucher, ulasan, wishlist, chat, hasil uji, langganan legacy, permohonan survei, laporan krisis, titik prioritas, dan sumber air. Data demo diberi penanda yang jelas dan bukan dokumen legalitas, hasil uji resmi, atau laporan faktual.

Seed hanya berjalan untuk MySQL lokal, menolak `NODE_ENV=production`, dan memerlukan konfirmasi eksplisit. Dari PowerShell pada folder `backend`:

```powershell
$env:AIR_PASTI_SEED_DEMO = "YES"
$env:AIR_PASTI_DEMO_PASSWORD = "ganti-dengan-password-lokal-kuat-minimal-12-karakter"
npm run seed:demo
Remove-Item Env:AIR_PASTI_SEED_DEMO
Remove-Item Env:AIR_PASTI_DEMO_PASSWORD
```

Email akun demo: `admin@rahmautiya.com`, `mitra@rahmautiya.com`, dan `pembeli@rahmautiya.com`. Ketiganya memakai password lokal yang Anda set di `AIR_PASTI_DEMO_PASSWORD`; seed menyimpan hash bcrypt salt 10 dan tidak mencetak password.

Seed dapat dijalankan ulang untuk menyegarkan data demo dengan aman. Akun atau kode transaksi dengan identitas yang sama tetapi bukan milik seed akan menyebabkan proses berhenti, bukan ditimpa.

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

## Akses melalui Laragon Apache

Untuk URL `http://localhost/air_pasti/admin`, letakkan proyek di `C:\laragon\www\air_pasti`, pastikan Apache mengizinkan `.htaccess` (`AllowOverride All`) dan modul `mod_rewrite` aktif, lalu buat build frontend dan jalankan API:

```powershell
npm --prefix frontend run build
npm --prefix backend start
```

Apache melayani build yang sudah ada dan `.htaccess` meneruskan route aplikasi seperti `/marketplace` dan `/admin` ke `index.php`, termasuk saat halaman di-refresh; API tetap berjalan terpisah di port `3000`. Cek API di `http://localhost:3000/api/health`. Halaman publik `http://localhost/air_pasti/` memuat tombol Masuk/Daftar; setelah login, pengguna diarahkan sesuai role. Katalog marketplace tersedia langsung di `http://localhost/air_pasti/marketplace`. URL admin `http://localhost/air_pasti/admin` memerlukan akun ADMIN dan akan meminta login jika belum ada sesi.

## Fitur saat ini

- Peta Leaflet titik krisis, sumber air, dan depot; laporan krisis dicatat ke MySQL.
- Halaman publik kualitas air menampilkan pH/TDS dan tanggal pengujian yang benar-benar tercatat; depot tanpa hasil uji ditandai jelas, bukan diberi angka contoh.
- Form laporan krisis menerima pinpoint GPS atau koordinat manual dan membatasi titik laporan ke wilayah Pulau Bangka.
- Pendaftaran pembeli/penjual/kurir tersimpan secara transaksional di MySQL dengan hash bcrypt; akun langsung aktif, mendapat sesi login, dan dapat login kembali menggunakan email atau nomor telepon. Profil depot/kurir tetap menunggu verifikasi admin sebelum fitur operasionalnya aktif; akun admin hanya dibuat melalui pengaturan server.
- CAPTCHA login/registrasi memakai verifikasi server-side Cloudflare Turnstile jika key dikonfigurasi; tantangan matematika hanya fallback development dan tidak digunakan pada mode produksi.
- Katalog marketplace di halaman khusus `/marketplace` dengan kategori, pencarian/filter, wishlist, chat, checkout, voucher, alamat, ongkir berdasarkan jarak/radius depot, unggah bukti pembayaran, dan riwayat pembeli.
- POS depot mencatat pelanggan/transaksi dan mengurangi stok secara transaksional.
- Kartu produk dapat dibuka untuk detail lengkap; produk demo memakai ilustrasi SVG lokal agar gambar produk selalu tersedia tanpa layanan gambar pihak ketiga.
- Dashboard penjual dan admin; statistik MySQL, manajemen pengguna/pembeli/penjual/kurir, verifikasi depot/kurir, produk, transaksi/pembayaran/pengiriman, rekrutmen, laporan penjualan/keuangan, peta, kualitas air, laporan krisis, notifikasi sistem, dan log aktivitas admin.
- Ringkasan penjualan/produk/depot dan analitik admin mengecualikan transaksi seed dengan nomor `DEMO-`; rentang tanggal laporan dapat diterapkan pada analitik.
- Ongkir menggunakan konfigurasi internal `shipping_services` dan perhitungan jarak Haversine. Integrasi provider kurir eksternal belum dikonfigurasi karena belum ada provider/API key yang ditentukan.

Data lokasi dan hasil kualitas air merupakan informasi operasional; perbarui dan verifikasi melalui sumber resmi sebelum dipakai sebagai klaim kesehatan.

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

## Fitur saat ini

- Peta Leaflet titik krisis, sumber air, dan depot; laporan krisis dicatat ke MySQL.
- Halaman publik kualitas air menampilkan pH/TDS dan tanggal pengujian yang benar-benar tercatat; depot tanpa hasil uji ditandai jelas, bukan diberi angka contoh.
- Form laporan krisis menerima pinpoint GPS atau koordinat manual dan membatasi titik laporan ke wilayah Pulau Bangka.
- Pendaftaran pembeli/penjual tersimpan secara transaksional di MySQL dengan hash bcrypt; akun langsung mendapat sesi login dan dapat login kembali menggunakan email atau nomor telepon. Pendaftaran penjual sekaligus membuat profil depot berstatus pending; akun admin hanya dibuat melalui pengaturan server.
- Katalog penjual, stok, pencarian/filter, wishlist, chat, checkout, voucher, alamat, ongkir berdasarkan jarak/radius depot, unggah bukti pembayaran, dan riwayat pembeli.
- POS depot mencatat pelanggan/transaksi dan mengurangi stok secara transaksional.
- Kartu produk dapat dibuka untuk detail lengkap; produk demo memakai ilustrasi SVG lokal agar gambar produk selalu tersedia tanpa layanan gambar pihak ketiga.
- Dashboard penjual dan admin; analitik penjualan, pesanan, pembeli, produk terlaris, top seller, verifikasi depot/pembayaran, serta pengajuan retur.
- Ongkir menggunakan konfigurasi internal `shipping_services` dan perhitungan jarak Haversine. Integrasi provider kurir eksternal belum dikonfigurasi karena belum ada provider/API key yang ditentukan.

Data lokasi dan hasil kualitas air merupakan informasi operasional; perbarui dan verifikasi melalui sumber resmi sebelum dipakai sebagai klaim kesehatan.

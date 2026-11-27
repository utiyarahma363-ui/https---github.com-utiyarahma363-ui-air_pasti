# PLANNING.MD: ARSITEKTUR SISTEM AIR PASTI
**Platform Marketplace & Pemetaan Geospasial Distribusi Air Bersih (Pulau Bangka)**
*Dokumen Panduan Implementasi Arsitek (Architect Phase) untuk Junior Programmer / AI Model Pelaksana*

---

## 1. Ringkasan Eksekutif & Sasaran Proyek
Proyek **AIR PASTI** bertujuan menyediakan solusi digital hibrida antara **Marketplace Air Bersih / Galon Isi Ulang** dan **Sistem Informasi Geospasial (GIS)** untuk menangani krisis air bersih di Kabupaten Bangka dan sekitarnya. 

Dokumen ini disusun sebagai cetak biru arsitektur tingkat tinggi (*high-level blueprint*) yang memandu tim pengembang atau model AI pelaksana agar implementasi berjalan terarah, modular, teruji, dan sesuai standar keamanan industri.

---

## 2. Stack Teknologi & Standar Rekayasa
- **Runtime & Package Manager:** Bun (atau Node.js LTS v22+ kompatibel)
- **Backend Framework:** ElysiaJS (atau Express.js REST API terstruktur)
- **Database Engine:** MySQL 8.4 (menggunakan skema basis dari `air_pasti.sql`)
- **ORM / Query Builder:** Drizzle ORM (dengan driver `mysql2`)
- **Frontend & Styling:** Mobile-First Responsive Web dengan Tailwind CSS
- **Pemetaan Geospasial:** Leaflet.js / Google Maps API (koordinat Latitude/Longitude wilayah Bangka)
- **Keamanan & Autentikasi:** Bcrypt / Argon2 (enkripsi password), JWT (Session Bearer Token), Captcha verification
- **Testing Runner:** Bun Test (`bun test`)

---

## 3. Struktur Direktori Tingkat Tinggi (*Clean Modular Architecture*)

```text
air-pasti/
├── air_pasti.sql               # Skema basis database awal
├── planning.md                 # Dokumen arsitektur sistem (file ini)
├── issue.md                    # Daftar tugas pengujian & spesifikasi implementasi
├── drizzle.config.ts           # Konfigurasi migrasi Drizzle ORM
├── package.json                # Dependencies proyek
├── src/
│   ├── config/                 # Konfigurasi environment (DB, JWT, Port, Storage)
│   ├── db/
│   │   ├── index.ts            # Inisialisasi koneksi MySQL pool
│   │   └── schema.ts           # Definisi tabel Drizzle ORM (termasuk users & transaksi)
│   ├── middlewares/            # Auth guard, Role checker, Captcha validator, Error handler
│   ├── modules/
│   │   ├── auth/               # Registrasi, Login, Captcha, Hashing password
│   │   ├── geospatial/         # Titik prioritas krisis, sebaran sumber air, depot terdekat
│   │   ├── marketplace/        # Katalog galon, profil depot terverifikasi, sertifikat halal/dinkes
│   │   ├── shipping/           # Hitung jarak Haversine, kalkulasi ongkos kirim kurir
│   │   ├── orders/             # Checkout pesanan, langganan rutin, upload bukti transfer
│   │   └── admin/              # Metrik analitik (sales, orders, top buyers, top seller)
│   ├── utils/                  # Formatter rupiah, kalkulator jarak geospasial, image compressor
│   └── index.ts                # Server entry point
├── public/
│   └── uploads/                # Berkas upload bukti pembayaran & sertifikat depot
└── tests/                      # Skrip unit testing (Bun test)
    ├── auth.test.ts
    ├── geospatial.test.ts
    ├── marketplace.test.ts
    ├── shipping.test.ts
    ├── orders.test.ts
    └── admin.test.ts
```

---

## 4. Ekstensi Skema Database (Drizzle ORM & MySQL)
Mengintegrasikan skema `air_pasti.sql` yang sudah ada dengan kebutuhan marketplace:

1. **Tabel `users` (Manajemen Akses & Multi-Role):**
   - Kolom: `user_id`, `nama_lengkap`, `no_telepon`, `email`, `password_hash` (wajib dienkripsi bcrypt), `role` (`'pembeli'`, `'penjual'`, `'admin'`), `is_active`, `created_at`.
2. **Tabel `depot_penjual` (Profil Penjual Galon):**
   - Kolom: `id_depot`, `user_id` (FK), `nama_depot`, `alamat`, `latitude`, `longitude`, `nomor_izin_dinkes`, `nomor_sertifikat_halal`, `status_verifikasi` (`'pending'`, `'verified'`, `'rejected'`), `created_at`.
3. **Tabel `uji_kualitas` (Transparansi Hasil Lab):**
   - Kolom: `uji_id`, `id_depot` (FK), `tanggal_uji`, `ph_air`, `tds_ppm`, `status_kelayakan`, `laboratorium_penguji`.
4. **Tabel `transaksi` (Pembelian & Upload Pembayaran):**
   - Kolom: `id_transaksi`, `id_pelanggan` (FK), `id_depot` (FK), `id_paket` (FK), `jumlah_galon`, `subtotal`, `ongkir_kurir`, `total_biaya`, `metode_bayar`, `bukti_transfer_url`, `status_bayar` (`'menunggu_bukti'`, `'menunggu_verifikasi'`, `'lunas'`, `'ditolak'`), `created_at`.
5. **Tabel Geospasial Eksisting (`titik_prioritas`, `sumber_air`, `pesaing`, `pelanggan`, `paket_layanan`, `langganan`, `pengiriman`):**
   - Dipertahankan sesuai `air_pasti.sql` dan dihubungkan secara relasional dengan entitas pengguna dan transaksi.

---

## 5. Rencana Arsitektur Modul Inti (High-Level Modules)

### Modul 1: Autentikasi, Keamanan & Role-Based Access Control (RBAC)
- **Registrasi & Login Terpisah:** Form dan alur terpisah untuk Pembeli vs Penjual Depot vs Super Admin.
- **Enkripsi:** Wajib menggunakan *bcrypt* (*salt round* 10). Password mentah tidak boleh dicatat dalam log atau respon API.
- **Proteksi Captcha:** Endpoint login dan registrasi mewajibkan token captcha valid sebelum memproses otentikasi.
- **Otorisasi Ketat:** Middleware memvalidasi peran pengguna pada setiap rute privat. Pembeli dilarang mengakses data penjual lain; hanya admin yang dapat mengubah status verifikasi depot.

### Modul 2: Layanan Geospasial & Navigasi Peta (Bangka GIS)
- **Visualisasi Hotspot Krisis:** Menyediakan endpoint untuk mengambil GeoJSON titik krisis air berdasarkan `tingkat_krisis` ('berat', 'sedang', 'ringan') dari tabel `titik_prioritas`.
- **Pencarian Depot Terdekat:** Menerima koordinat pembeli (`lat`, `lng`), lalu melakukan query jarak dengan rumus matematika *Haversine* untuk mengembalikan daftar depot berizin terdekat dalam radius layanan.

### Modul 3: Marketplace Galon & Validasi Kualitas Air
- **Katalog Produk:** Menampilkan pilihan galon sekali beli, paket langganan mingguan/bulanan, dan layanan instalasi sumur bor/filter.
- **Badge Kepercayaan Kualitas:** Hanya depot yang memiliki status verifikasi `'verified'` dan data uji lab terbaru (pH 6.5 - 8.5) yang mendapatkan lencana *Verified Clean & Halal Water*.

### Modul 4: Integrasi Kurir & Kalkulasi Ongkir Otomatis
- **Estimasi Jarak Pengantaran:** Mengukur jarak kilometer rute pengantaran dari titik koordinat depot ke rumah pembeli.
- **Kalkulasi Biaya Transparan:** 
  - Tarif dasar kurir depot (misal: 0 - 3 km flat Rp5.000).
  - Biaya tambahan per kilometer di luar radius dasar.
  - Penjumlahan otomatis: $\text{Total} = \text{Harga Galon} + \text{Ongkos Kirim}$.

### Modul 5: Alur Pembayaran & Upload Bukti Transfer
- **Sistem Pembayaran Manual yang Aman:** Mendukung transfer bank dan scan QRIS.
- **Modul Upload Berkas:** Validasi tipe MIME (hanya `image/jpeg`, `image/png`, `image/webp`), batas ukuran maksimal 2 MB, kompresi otomatis, dan penyimpanan dengan nama file hash acak.
- **Alur Status:** Pengguna mengunggah bukti $\rightarrow$ pesanan beralih ke status `'menunggu_verifikasi'` $\rightarrow$ Penjual/Admin meninjau bukti $\rightarrow$ konfirmasi lunas $\rightarrow$ perintah kurir aktif.

### Modul 6: Dashboard Analitik Admin & Dashboard Pembeli
- **Dashboard Admin:** Endpoint agregasi database untuk menghitung:
  - Total omzet transaksi lunas (`SUM(total_biaya)`).
  - Total pesanan dan persentase pesanan berhasil.
  - Jumlah pembeli aktif di wilayah Bangka.
  - Peringkat depot dengan penjualan terbanyak (*Top Seller*).
  - Produk dan paket langganan paling diminati (*Top Volume*).
- **Dashboard Pembeli:** Antarmuka riwayat transaksi lengkap, status langganan aktif, dan tombol pemesanan ulang cepat (*1-click reorder*).

---

## 6. Pedoman Performa & Optimasi (Lightweight & Mobile-Friendly)
1. **Frontend Ringan:** Gunakan komponen berbasis utility Tailwind CSS tanpa library CSS pihak ketiga yang berat.
2. **Optimasi Aset:** Format gambar otomatis dikonversi ke WebP/AVIF beresolusi terukur.
3. **Pemuatan Peta:** Inisialisasi peta secara *lazy load* (hanya ketika pengguna membuka tab/halaman peta).
4. **Indeks Database:** Pastikan kolom koordinat (`latitude`, `longitude`), `status`, dan kunci asing (`foreign keys`) memiliki indeks di MySQL.

---

## 7. Langkah Transisi ke Fase Pekerja (Worker Phase)
1. **Langkah 1:** Jalankan issue task dari dokumen `issue.md`.
2. **Langkah 2:** Setup repositori dan migrasikan struktur tabel dengan Drizzle ORM.
3. **Langkah 3:** Implementasikan endpoint API modular sesuai dengan spesifikasi unit test.
4. **Langkah 4:** Validasi seluruh skenario pengujian dengan perintah `bun test`.


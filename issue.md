# Issue: Rencana Pengujian Komprehensif (Unit Testing) API AIR PASTI

**Label:** `testing`, `backend`, `unit-test`, `api`  
**Assignee:** *Junior Programmer / AI Implementation Model*  
**Test Runner:** `bun test`  
**Direktori Target:** `tests/`

---

## 📌 Ringkasan Tugas
Buatkan rangkaian unit test menyeluruh untuk seluruh API platform **AIR PASTI** menggunakan test runner `bun test`. 

> **Aturan Wajib Pengujian:**
> 1. **Pembersihan Data (Teardown & Isolation):** Pada setiap skenario pengujian (`beforeEach` / `afterEach`), bersihkan atau hapus data *dummy* terkait dari database agar setiap uji coba bersifat terisolasi, konsisten, dan dapat diulang (*idempotent*).
> 2. **Tingkat Instruksi:** Instruksi di bawah ini sengaja dibuat pada tingkat *high-level*. Tim pelaksana (junior programmer atau model AI murah) bertanggung jawab menuliskan implementasi detail skrip pengujiannya di file masing-masing pada folder `tests/`.

---

## 🧪 Skenario Pengujian per Modul API

### 1. Modul Autentikasi & Keamanan (`tests/auth.test.ts`)
- [ ] **Skenario 1.1 - Registrasi Pengguna Baru Berhasil:**
  - Uji registrasi role `pembeli` dan role `penjual` dengan payload lengkap dan captcha yang valid.
  - Verifikasi bahwa password yang tersimpan di database dalam bentuk hash terenkripsi (bukan plain-text).
  - Ekspektasi: Respon HTTP 201 Created dan token otentikasi.
- [ ] **Skenario 1.2 - Kegagalan Validasi Captcha:**
  - Uji registrasi/login dengan captcha salah atau kadaluarsa.
  - Ekspektasi: Respon HTTP 400 Bad Request dengan pesan kesalahan validasi captcha.
- [ ] **Skenario 1.3 - Login dengan Kredensial Valid:**
  - Uji login pengguna terdaftar dengan email/no telepon dan password benar.
  - Ekspektasi: Respon HTTP 200 OK dengan JWT token dan objek data profil pengguna.
- [ ] **Skenario 1.4 - Login dengan Password Salah:**
  - Uji login dengan password yang keliru.
  - Ekspektasi: Respon HTTP 401 Unauthorized tanpa membocorkan detail spesifik akun.
- [ ] **Skenario 1.5 - Proteksi Role-Based Access Control (RBAC):**
  - Uji akses ke endpoint khusus admin menggunakan token pembeli/penjual.
  - Ekspektasi: Respon HTTP 403 Forbidden.

---

### 2. Modul Geospasial & Peta Titik Krisis (`tests/geospatial.test.ts`)
- [ ] **Skenario 2.1 - Pengambilan Data Titik Prioritas Krisis Air:**
  - Uji endpoint untuk mendapatkan seluruh daftar titik krisis di Kabupaten Bangka dari tabel `titik_prioritas`.
  - Ekspektasi: Respon HTTP 200 OK, array berisi data koordinat, kecamatan, dan tingkat krisis ('berat', 'sedang', 'ringan').
- [ ] **Skenario 2.2 - Filter Data Geospasial Berdasarkan Wilayah/Kategori:**
  - Uji query parameter berdasarkan kecamatan (contoh: 'Sungailiat') dan tingkat krisis.
  - Ekspektasi: Respon HTTP 200 OK dengan data yang terfilter akurat.
- [ ] **Skenario 2.3 - Pencarian Depot Terdekat Berdasarkan Koordinat GPS:**
  - Kirim koordinat lintang & bujur (`latitude`, `longitude`) pembeli.
  - Ekspektasi: Respon HTTP 200 OK berisi daftar depot berizin terurut dari jarak terdekat ke terjauh.

---

### 3. Modul Marketplace & Depot Mitra Tersertifikasi (`tests/marketplace.test.ts`)
- [ ] **Skenario 3.1 - Pendaftaran Depot Penjual dengan Dokumen Legalitas:**
  - Uji submit data depot galon disertai nomor sertifikat halal dan izin Dinkes.
  - Ekspektasi: Respon HTTP 201 Created dengan status depot awal `'pending'`.
- [ ] **Skenario 3.2 - Verifikasi Depot oleh Admin:**
  - Uji pembaruan status verifikasi depot menjadi `'verified'` menggunakan hak akses admin.
  - Ekspektasi: Respon HTTP 200 OK dan status berubah di database.
- [ ] **Skenario 3.3 - Pengambilan Riwayat Uji Kualitas Air (pH & TDS):**
  - Uji endpoint untuk melihat data uji laboratorium kelayakan air pada depot.
  - Ekspektasi: Respon HTTP 200 OK dengan nilai pH dan status kelayakan air.
- [ ] **Skenario 3.4 - Pengambilan Katalog Produk & Paket Layanan:**
  - Uji pengambilan data dari tabel `paket_layanan` (galon harian, bor sumur, filter).
  - Ekspektasi: Respon HTTP 200 OK dengan format harga dan satuan yang benar.

---

### 4. Modul Kurir & Kalkulasi Ongkos Kirim (`tests/shipping.test.ts`)
- [ ] **Skenario 4.1 - Kalkulasi Jarak Antara Depot dan Pembeli:**
  - Kirim koordinat depot dan koordinat alamat pengantaran pembeli.
  - Ekspektasi: Respon HTTP 200 OK dengan jarak dalam satuan kilometer yang presisi.
- [ ] **Skenario 4.2 - Perhitungan Ongkir dan Total Biaya:**
  - Uji perhitungan ongkir berdasarkan formula tarif dasar + jarak tambahan.
  - Verifikasi bahwa total biaya adalah penjumlahan dari subtotal paket + ongkir kurir.
  - Ekspektasi: Respon HTTP 200 OK dengan nilai numerik yang terverifikasi secara matematis.
- [ ] **Skenario 4.3 - Validasi Batas Wilayah Pengantaran:**
  - Kirim koordinat di luar wilayah jangkauan Pulau Bangka.
  - Ekspektasi: Respon HTTP 400 atau pesan bahwa lokasi di luar jangkauan layanan kurir.

---

### 5. Modul Pemesanan, Langganan & Bukti Pembayaran (`tests/orders.test.ts`)
- [ ] **Skenario 5.1 - Pembuatan Pesanan Galon Baru (Checkout):**
  - Uji pembuatan pesanan galon satuan oleh pembeli.
  - Ekspektasi: Respon HTTP 201 Created dengan status pesanan `'menunggu_bukti'`.
- [ ] **Skenario 5.2 - Pendaftaran Paket Langganan Rutin:**
  - Uji aktivasi langganan mingguan/bulanan (`langganan` & `pengiriman`).
  - Ekspektasi: Respon HTTP 201 Created dengan status `'aktif'` dan jadwal pengantaran.
- [ ] **Skenario 5.3 - Upload Berkas Bukti Pembayaran Transfer:**
  - Uji upload file gambar bukti transfer (format JPG/PNG/WebP, < 2 MB).
  - Ekspektasi: Respon HTTP 200 OK, URL berkas tersimpan, status pesanan beralih ke `'menunggu_verifikasi'`.
- [ ] **Skenario 5.4 - Penolakan Upload Berkas Tidak Valid:**
  - Uji upload file dengan ekstensi terlarang (contoh: `.exe` atau `.txt`) atau ukuran melebihi batas.
  - Ekspektasi: Respon HTTP 400 Bad Request atau 415 Unsupported Media Type.
- [ ] **Skenario 5.5 - Konfirmasi Pembayaran oleh Penjual/Admin:**
  - Uji pengubahan status transaksi menjadi `'lunas'`.
  - Ekspektasi: Respon HTTP 200 OK dan pembaruan riwayat pesanan pembeli.
- [ ] **Skenario 5.6 - Riwayat Pembelian pada Dashboard Pembeli:**
  - Uji pengambilan seluruh riwayat pesanan milik akun pembeli yang sedang login.
  - Ekspektasi: Respon HTTP 200 OK hanya mengembalikan transaksi milik pembeli tersebut.

---

### 6. Modul Analitik & Dashboard Admin (`tests/admin.test.ts`)
- [ ] **Skenario 6.1 - Pengambilan Metrik Total Sales & Total Orders:**
  - Uji endpoint ringkasan analitik admin.
  - Ekspektasi: Respon HTTP 200 OK dengan nilai akumulasi pendapatan lunas dan jumlah order.
- [ ] **Skenario 6.2 - Pengambilan Metrik Total Pembeli & Pembelian Terbanyak:**
  - Uji penghitungan jumlah pembeli terdaftar dan kawasan/pelanggan dengan volume pesanan tertinggi.
  - Ekspektasi: Respon HTTP 200 OK dengan data agregasi yang akurat.
- [ ] **Skenario 6.3 - Peringkat Penjual Terbaik (Top Seller Depot):**
  - Uji agregasi data depot dengan volume penjualan dan kepatuhan pengiriman tertinggi.
  - Ekspektasi: Respon HTTP 200 OK dengan daftar depot terurut secara *descending*.

---

## 🚀 Kriteria Keberhasilan (Definition of Done)
1. Seluruh skrip unit test tersimpan rapi di folder `tests/`.
2. Seluruh skenario dapat dieksekusi dengan perintah:
   ```bash
   bun test
   ```
3. Tingkat kelulusan tes mencapai **100% (All tests passing)** tanpa ada *inter-test side effect* (karena setiap skenario membersihkan datanya secara mandiri).


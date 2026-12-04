# AIR PASTI - Login Publik dan Konfigurasi Laragon

Tanggal: 2026-12-04

## Alamat Layanan

- Frontend Vite: `http://localhost:5173`
- Backend Express: `http://127.0.0.1:3000`
- Health API: `http://127.0.0.1:3000/api/health`
- Status API: `http://127.0.0.1:3000/api/status`
- MySQL Laragon: `127.0.0.1:3306`
- Database: `air_pasti`

`http://localhost/air_pasti/` tidak digunakan sebagai URL utama frontend React karena proyek saat ini dijalankan dengan Vite dan Express terpisah. Apache Laragon dapat tetap dipakai untuk database atau deployment build, tetapi URL utama pengembangan adalah port 5173.

## Dashboard Berdasarkan Role

- Admin: `http://localhost:5173/admin/dashboard`
- Penjual: `http://localhost:5173/seller/dashboard`
- Pembeli: `http://localhost:5173/buyer/dashboard`
- Kurir: `http://localhost:5173/courier/dashboard`

## Integrasi Login

Satu halaman login publik digunakan untuk seluruh role.

Alur:
1. Frontend mengirim email/nomor telepon dan password.
2. Backend mengambil role pengguna dari tabel `users`.
3. Backend menerbitkan JWT.
4. Frontend hanya memperbaiki tampilan dan URL melalui role yang dikirim sebagai hasil autentikasi backend.
5. Refresh halaman memanggil `/api/auth/me` dan mempertahankan/mengoreksi dashboard berdasarkan role.
6. Logout menghapus token dan mengembalikan ke halaman utama.
7. URL dashboard tanpa sesi diarahkan ke halaman utama dan membuka dialog login.
8. URL dashboard yang tidak sesuai dengan role menampilkan halaman akses ditolak; dashboard role lain tidak dirender.

Registrasi admin publik tetap ditolak. Akun admin dibuat melalui mekanisme seed atau skrip khusus.

## Konfigurasi

- Frontend API: `frontend/.env.example` menggunakan `VITE_API_URL=http://127.0.0.1:3000/api`.
- Backend `.env`: MySQL `127.0.0.1:3306`, database `air_pasti`, port API `3000`.
- CORS: mendukung `http://localhost:5173`, `http://127.0.0.1:5173`, `http://localhost`, dan `http://127.0.0.1`.

## Menjalankan

Terminal tunggal:

```bat
start-air-pasti.bat
```

Atau terminal terpisah:

```powershell
cd backend
npm install
npm run dev
```

```powershell
cd frontend
npm install
npm run dev
```

## Menghentikan

```bat
stop-air-pasti.bat
```

Skrip hanya menghentikan proses Node yang command line atau proses peluncurnya cocok dengan folder proyek AIR PASTI. Skrip tidak lagi menghentikan proses lain hanya karena memakai port 3000 atau 5173. MySQL Laragon tidak dihentikan.

Jika backend yang sudah berjalan berasal dari peluncuran lama/manual tanpa path proyek pada command line atau proses peluncurnya, skrip sengaja tidak menghentikan proses yang identitasnya tidak dapat dipastikan. Hentikan proses tersebut dari terminal asal dengan `Ctrl+C`, lalu jalankan ulang `start-air-pasti.bat` agar proses berikutnya dapat dikenali dengan aman.

## Pengujian

- Frontend build berhasil.
- API health dan database berhasil.
- Login admin, penjual, dan pembeli berhasil.
- Login kurir uji berhasil.
- Admin diarahkan ke `/admin/dashboard`.
- Penjual diarahkan ke `/seller/dashboard`.
- Pembeli diarahkan ke `/buyer/dashboard`.
- Kurir diarahkan ke `/courier/dashboard`.
- Pembeli ditolak saat mengakses `/api/admin/overview`.
- Browser: pembeli tetap terautentikasi setelah refresh, melihat akses ditolak pada `/admin/dashboard`, dan logout mengembalikan ke halaman publik.
- Browser: URL dashboard tanpa token kembali ke `/` dan membuka dialog login.
- Skrip `start-air-pasti.bat` memvalidasi health backend dan respons Vite pada port yang dikonfigurasi.
- Proses `stop-air-pasti.bat` diverifikasi dengan pemindaian dry-run; tidak dijalankan untuk menghindari penghentian layanan aktif saat ini.
- Semua URL dashboard role valid di Vite dan mengembalikan HTTP 200.
- CORS frontend origin berhasil.
- Backend 32/32 API test dan integration test utama berhasil.

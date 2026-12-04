# AIR PASTI - Laporan Registrasi dan Rekrutmen Kurir

Tanggal: 2026-12-04

## Audit

- `users.role` sebelumnya hanya mendukung `pembeli`, `penjual`, dan `admin`.
- Registrasi publik sebelumnya hanya menerima pembeli dan penjual.
- Login belum mengembalikan profil kurir atau mengarahkan kurir ke dashboard khusus.
- Belum terdapat tabel lowongan, lamaran, kemitraan, penugasan, riwayat, dan penghasilan kurir.
- Akun admin tetap dibuat melalui seed/skrip admin dan tidak tersedia pada registrasi publik.

## Perubahan Database

Migrasi: `migrations/003_courier_accounts.sql`

Perubahan:
- Role `users` ditambah `kurir`.
- Kolom informasi depot tambahan ditambahkan secara aman.
- Ditambahkan `courier_profiles`.
- Ditambahkan `courier_jobs`.
- Ditambahkan `courier_applications`.
- Ditambahkan `depot_couriers`.
- Ditambahkan `courier_assignments`.
- Ditambahkan `courier_delivery_history`.
- Ditambahkan `courier_earnings`.

Perintah migrasi:

```powershell
cd backend
npm run migrate:courier
```

## Backend

File utama:
- `backend/routes/auth.js`
- `backend/routes/courier.js`
- `backend/routes/app.js`
- `backend/server.js`
- `backend/scripts/migrate-courier.js`

Fitur API:
- Registrasi pembeli, penjual, dan kurir.
- Login berdasarkan role dari backend.
- Profil dan ketersediaan kurir.
- Lowongan kurir oleh penjual.
- Lamaran kurir.
- Penerimaan/penolakan lamaran.
- Kemitraan kurir dengan depot.
- Penugasan pengantaran dan riwayat status.
- Verifikasi profil kurir oleh admin.
- Dashboard ringkasan kurir.

## Frontend

File utama: `frontend/src/App.jsx`

Perubahan:
- Pilihan jenis akun pembeli, penjual, kurir, dan indikator admin khusus.
- Formulir konfirmasi password.
- Formulir kendaraan, jadwal kerja, area kerja, radius, dan identitas kurir.
- Dashboard kurir dengan ketersediaan kerja, lowongan, lamaran, tugas, dan penghasilan.
- Panel rekrut kurir pada dashboard penjual.
- Panel verifikasi kurir pada dashboard admin.
- Login diarahkan ke dashboard berdasarkan role backend.

## Pengujian

- Backend suite: 32/32 API test lulus.
- Integration suite: 7 alur lulus.
- Registrasi kurir uji berhasil.
- Role hasil login kurir adalah `kurir`.
- Verifikasi kurir oleh admin berhasil.
- Depot berhasil membuat lowongan.
- Kurir berhasil melamar.
- Depot berhasil menerima lamaran.
- Kurir menjadi mitra aktif depot.
- Penugasan pesanan berhasil dibuat.
- Status pengantaran berhasil melewati `offered`, `accepted`, `picked_up`, `on_delivery`, dan `delivered`.
- Data uji kurir, lamaran, lowongan, alamat, dan pesanan telah dibersihkan.

## Status yang Belum Lengkap

- Upload foto profil, foto kendaraan, dan dokumen identitas masih dapat ditingkatkan menjadi upload Multer pada formulir kurir.
- Peta lokasi/koordinat kurir belum memiliki pemilih peta khusus pada form.
- Penghasilan belum dihitung dari kebijakan upah depot secara otomatis; nominal dipertahankan sebagai input depot.
- React Router URL khusus `/buyer/dashboard`, `/seller/dashboard`, `/courier/dashboard`, dan `/admin/dashboard` belum dipisahkan secara URL; saat ini routing berbasis role state dipertahankan agar tidak merusak struktur lama.

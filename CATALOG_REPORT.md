# AIR PASTI - Laporan Penambahan Katalog

Tanggal: 2026-12-04

## Ringkasan

- Jumlah kategori sebelum penambahan: 5
- Jumlah produk aktif sebelum penambahan: 6
- Jumlah kategori setelah penambahan: 9
- Jumlah produk aktif setelah penambahan: 45
- Semua kategori memiliki 5 produk aktif.

## Status per Kategori

| Kategori | Jumlah | Status |
|---|---:|---|
| Air Isi Ulang | 5 | Terpenuhi |
| Air Minum Kemasan | 5 | Terpenuhi |
| Air Mineral | 5 | Terpenuhi |
| Filter Air | 5 | Terpenuhi |
| Air Galon | 5 | Terpenuhi |
| Galon Kosong | 5 | Terpenuhi |
| Paket Langganan | 5 | Terpenuhi |
| Perlengkapan Depot | 5 | Terpenuhi |
| Sumur Bor | 5 | Terpenuhi |

## Produk yang Ditambahkan

Produk tambahan diberi label `[DEMO]` pada nama paket sehingga tidak dicampur dengan katalog nyata.

### Air Galon
Galon Mineral 19 L, Galon Isi Ulang Reguler, Galon Isi Ulang dengan Antar, Galon Premium Proses UV, serta produk galon demo sebelumnya.

### Air Minum Kemasan
Air gelas 240 ml, botol 330 ml, botol 1.500 ml, paket campuran kemasan, serta produk AMDK demo sebelumnya.

### Air Mineral
Botol 500 ml, botol 330 ml, botol 750 ml, gelas 220 ml, dan galon 19 liter.

### Air Isi Ulang
Isi ulang 15 liter, 19 liter, botol 1 liter, antar rumah, dan kebutuhan kantor.

### Galon Kosong
Polos 19 L, biru 19 L, bekas layak, mini 5 L, dan cetakan baru 19 L.

### Perlengkapan Depot
Tutup galon, segel galon, keran galon, paket pembersih galon, dan pompa galon listrik.

### Paket Langganan
Paket mingguan, bulanan, dua minggu, tiga bulan, dan langganan kantor mingguan.

### Sumur Bor
Survei awal, sumur dangkal, sumur menengah, paket pengeboran dan uji kualitas, serta layanan survei/pengeboran demo sebelumnya.

### Filter Air
Filter sedimen, karbon aktif, filter rumah multi tahap, perawatan/penggantian filter, serta instalasi filter demo sebelumnya.

## Integrasi

- Tabel utama: `seller_products`
- Nama dan harga: `paket_layanan`
- Penjual/depot: `depot_penjual`
- Keranjang: `shopping_carts`
- Gambar: `frontend/public/images/products`
- Seed: `backend/scripts/seed-demo.js`
- API katalog: `/api/app/products`
- API keranjang: `/api/app/cart`

## Verifikasi

- MySQL aktif dan berisi 45 produk aktif.
- Semua 9 kategori memiliki 5 produk aktif.
- Frontend berhasil dibangun.
- API 32/32 dan integration test 7 alur lulus.
- Login pembeli berhasil.
- API katalog mengembalikan 45 produk.
- Tambah dan hapus keranjang berhasil diuji.
- Rating dan jumlah terjual tidak dibuat statis; rating hanya ditampilkan bila ada ulasan, sedangkan jumlah terjual dihitung dari transaksi database berstatus lunas.

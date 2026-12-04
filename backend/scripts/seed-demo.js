require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');

const DEMO_ACCOUNTS = [
  {
    fullName: 'Rahma Utiya - Admin Demo',
    phone: '081234567801',
    email: 'admin@rahmautiya.com',
    role: 'admin'
  },
  {
    fullName: 'Rahma Utiya - Mitra Demo',
    phone: '081234567802',
    email: 'mitra@rahmautiya.com',
    role: 'penjual'
  },
  {
    fullName: 'Rahma Utiya - Pembeli Demo',
    phone: '081234567803',
    email: 'pembeli@rahmautiya.com',
    role: 'pembeli'
  }
];

const PRODUCTS = [
  {
    key: 'GALON-19L',
    name: 'Galon Isi Ulang 19 L (Demo)',
    type: 'galon',
    price: 8000,
    unit: 'per galon',
    description: 'Contoh produk galon 19 liter. Data simulasi untuk demonstrasi.',
    category: 'galon-isi-ulang',
    stock: 120,
    promoPrice: 7000,
    weight: 19000,
    imageUrl: '/images/products/galon-isi-ulang.svg',
    delivery: 'keduanya'
  },
  {
    key: 'MINGGUAN-4-GALON',
    name: 'Paket Mingguan 4 Galon (Demo)',
    type: 'galon',
    price: 30000,
    unit: 'per paket',
    description: 'Contoh paket mingguan empat galon dengan jadwal pengantaran terencana.',
    category: 'paket-langganan',
    stock: 40,
    promoPrice: null,
    weight: 76000,
    imageUrl: '/images/products/paket-mingguan.svg',
    delivery: 'kurir_depot'
  },
  {
    key: 'BULANAN-16-GALON',
    name: 'Paket Bulanan 16 Galon (Demo)',
    type: 'galon',
    price: 115000,
    unit: 'per paket',
    description: 'Contoh paket bulanan enam belas galon untuk rumah tangga.',
    category: 'paket-langganan',
    stock: 20,
    promoPrice: 110000,
    weight: 304000,
    imageUrl: '/images/products/paket-bulanan.svg',
    delivery: 'kurir_depot'
  },
  {
    key: 'AMDK-600ML',
    name: 'Air Mineral 600 ml - 24 Botol (Demo)',
    type: 'galon',
    price: 48000,
    unit: 'per dus',
    description: 'Contoh air minum kemasan botol. Data simulasi untuk demonstrasi.',
    category: 'air-kemasan',
    stock: 35,
    promoPrice: null,
    weight: 14400,
    imageUrl: '/images/products/air-kemasan.svg',
    delivery: 'keduanya'
  },
  {
    key: 'SUMUR-BOR',
    name: 'Survei dan Pengeboran Sumur (Demo)',
    type: 'bor',
    price: 4500000,
    unit: 'per titik',
    description: 'Contoh layanan survei lokasi dan pengeboran sumur rumah tangga.',
    category: 'sumur-bor',
    stock: 5,
    promoPrice: null,
    weight: 0,
    imageUrl: '/images/products/sumur-bor.svg',
    delivery: 'keduanya'
  },
  {
    key: 'FILTER-AIR',
    name: 'Instalasi Filter Air Rumah (Demo)',
    type: 'filter',
    price: 750000,
    unit: 'per unit',
    description: 'Contoh instalasi filter sedimen dan karbon aktif.',
    category: 'filter-air',
    stock: 12,
    promoPrice: null,
    weight: 0,
    imageUrl: '/images/products/filter-air.svg',
    delivery: 'keduanya'
  },
  { key: 'GALON-MINERAL', name: 'Galon Mineral 19 L (Demo)', type: 'galon', price: 18000, unit: 'per galon', description: 'Contoh galon air mineral kemasan 19 liter.', category: 'galon-isi-ulang', stock: 60, promoPrice: 17000, weight: 19000, imageUrl: '/images/products/galon-isi-ulang.svg', delivery: 'keduanya' },
  { key: 'GALON-REGULER', name: 'Galon Isi Ulang Reguler (Demo)', type: 'galon', price: 9000, unit: 'per galon', description: 'Layanan isi ulang galon untuk kebutuhan harian.', category: 'galon-isi-ulang', stock: 100, promoPrice: null, weight: 19000, imageUrl: '/images/products/galon-isi-ulang.svg', delivery: 'keduanya' },
  { key: 'GALON-ANTAR', name: 'Galon Isi Ulang dengan Antar (Demo)', type: 'galon', price: 12000, unit: 'per galon', description: 'Layanan isi ulang galon lengkap dengan pengantaran depot.', category: 'galon-isi-ulang', stock: 80, promoPrice: 11000, weight: 19000, imageUrl: '/images/products/galon-isi-ulang.svg', delivery: 'kurir_depot' },
  { key: 'GALON-PREMIUM', name: 'Galon Premium Proses UV (Demo)', type: 'galon', price: 15000, unit: 'per galon', description: 'Contoh layanan isi ulang dengan proses UV dan ozon.', category: 'galon-isi-ulang', stock: 55, promoPrice: null, weight: 19000, imageUrl: '/images/products/galon-isi-ulang.svg', delivery: 'keduanya' },
  { key: 'AMDK-GELAS', name: 'Air Minum Kemasan Gelas 240 ml (Demo)', type: 'galon', price: 38000, unit: 'per karton', description: 'Contoh kemasan gelas air minum untuk acara.', category: 'air-kemasan', stock: 25, promoPrice: 35000, weight: 6000, imageUrl: '/images/products/air-kemasan.svg', delivery: 'keduanya' },
  { key: 'AMDK-330', name: 'Air Botol 330 ml - 24 Botol (Demo)', type: 'galon', price: 42000, unit: 'per dus', description: 'Contoh kemasan botol kecil isi 24.', category: 'air-kemasan', stock: 30, promoPrice: null, weight: 7920, imageUrl: '/images/products/air-kemasan.svg', delivery: 'keduanya' },
  { key: 'AMDK-1500', name: 'Air Botol 1.500 ml - 12 Botol (Demo)', type: 'galon', price: 52000, unit: 'per dus', description: 'Contoh kemasan botol besar isi 12.', category: 'air-kemasan', stock: 28, promoPrice: 49000, weight: 18000, imageUrl: '/images/products/air-kemasan.svg', delivery: 'keduanya' },
  { key: 'AMDK-PAKET', name: 'Paket Campuran Kemasan Air (Demo)', type: 'galon', price: 65000, unit: 'per paket', description: 'Contoh paket campuran botol dan gelas.', category: 'air-kemasan', stock: 18, promoPrice: null, weight: 12000, imageUrl: '/images/products/air-kemasan.svg', delivery: 'keduanya' },
  { key: 'MINERAL-500', name: 'Air Mineral Botol 500 ml - 24 pcs (Demo)', type: 'galon', price: 47000, unit: 'per dus', description: 'Contoh variasi air mineral botol 500 ml.', category: 'air-mineral', stock: 32, promoPrice: null, weight: 12000, imageUrl: '/images/products/air-mineral.svg', delivery: 'keduanya' },
  { key: 'MINERAL-330', name: 'Air Mineral Botol 330 ml - 24 pcs (Demo)', type: 'galon', price: 41000, unit: 'per dus', description: 'Contoh variasi air mineral botol 330 ml.', category: 'air-mineral', stock: 35, promoPrice: 39000, weight: 7920, imageUrl: '/images/products/air-mineral.svg', delivery: 'keduanya' },
  { key: 'MINERAL-750', name: 'Air Mineral Botol 750 ml - 12 pcs (Demo)', type: 'galon', price: 46000, unit: 'per dus', description: 'Contoh kemasan air mineral botol olahraga.', category: 'air-mineral', stock: 26, promoPrice: null, weight: 9000, imageUrl: '/images/products/air-mineral.svg', delivery: 'keduanya' },
  { key: 'MINERAL-GELAS', name: 'Air Mineral Gelas 220 ml - 48 pcs (Demo)', type: 'galon', price: 36000, unit: 'per karton', description: 'Contoh kemasan gelas air mineral untuk rapat.', category: 'air-mineral', stock: 24, promoPrice: null, weight: 10560, imageUrl: '/images/products/air-mineral.svg', delivery: 'keduanya' },
  { key: 'MINERAL-GALON', name: 'Air Mineral Galon 19 L (Demo)', type: 'galon', price: 22000, unit: 'per galon', description: 'Contoh air mineral dalam kemasan galon isi ulang.', category: 'air-mineral', stock: 45, promoPrice: 20000, weight: 19000, imageUrl: '/images/products/air-mineral.svg', delivery: 'keduanya' },
  { key: 'REFILL-15', name: 'Isi Ulang 15 Liter (Demo)', type: 'galon', price: 7500, unit: 'per isi', description: 'Layanan pengisian ulang ukuran 15 liter.', category: 'air-isi-ulang', stock: 70, promoPrice: null, weight: 15000, imageUrl: '/images/products/air-isi-ulang.svg', delivery: 'ambil_di_depot' },
  { key: 'REFILL-19', name: 'Isi Ulang 19 Liter (Demo)', type: 'galon', price: 8000, unit: 'per isi', description: 'Layanan pengisian ulang ukuran 19 liter.', category: 'air-isi-ulang', stock: 90, promoPrice: null, weight: 19000, imageUrl: '/images/products/air-isi-ulang.svg', delivery: 'keduanya' },
  { key: 'REFILL-BOTOL', name: 'Isi Ulang Botol 1 Liter (Demo)', type: 'galon', price: 3000, unit: 'per botol', description: 'Layanan isi ulang botol untuk penggunaan pribadi.', category: 'air-isi-ulang', stock: 120, promoPrice: null, weight: 1000, imageUrl: '/images/products/air-isi-ulang.svg', delivery: 'ambil_di_depot' },
  { key: 'REFILL-ANTAR', name: 'Isi Ulang Antar Rumah (Demo)', type: 'galon', price: 10000, unit: 'per galon', description: 'Layanan isi ulang dan pengantaran ke alamat pembeli.', category: 'air-isi-ulang', stock: 65, promoPrice: 9500, weight: 19000, imageUrl: '/images/products/air-isi-ulang.svg', delivery: 'kurir_depot' },
  { key: 'REFILL-BULK', name: 'Isi Ulang Kebutuhan Kantor (Demo)', type: 'galon', price: 75000, unit: 'per 10 galon', description: 'Layanan isi ulang dalam jumlah besar untuk kantor.', category: 'air-isi-ulang', stock: 20, promoPrice: 70000, weight: 190000, imageUrl: '/images/products/air-isi-ulang.svg', delivery: 'kurir_depot' },
  { key: 'GALON-KOSONG-PC', name: 'Galon Kosong Polos 19 L (Demo)', type: 'galon', price: 45000, unit: 'per galon', description: 'Contoh galon kosong 19 liter tanpa merek.', category: 'galon-kosong', stock: 40, promoPrice: null, weight: 1200, imageUrl: '/images/products/galon-kosong.svg', delivery: 'keduanya' },
  { key: 'GALON-KOSONG-BIRU', name: 'Galon Kosong Biru 19 L (Demo)', type: 'galon', price: 50000, unit: 'per galon', description: 'Contoh galon kosong berwarna biru.', category: 'galon-kosong', stock: 35, promoPrice: null, weight: 1200, imageUrl: '/images/products/galon-kosong.svg', delivery: 'keduanya' },
  { key: 'GALON-KOSONG-BEKA', name: 'Galon Kosong Bekas Layak (Demo)', type: 'galon', price: 25000, unit: 'per galon', description: 'Contoh galon bekas yang telah diperiksa layak dipakai.', category: 'galon-kosong', stock: 50, promoPrice: null, weight: 1200, imageUrl: '/images/products/galon-kosong.svg', delivery: 'keduanya' },
  { key: 'GALON-KOSONG-MINI', name: 'Galon Kosong Mini 5 L (Demo)', type: 'galon', price: 18000, unit: 'per galon', description: 'Contoh galon kosong ukuran 5 liter.', category: 'galon-kosong', stock: 45, promoPrice: null, weight: 500, imageUrl: '/images/products/galon-kosong.svg', delivery: 'keduanya' },
  { key: 'GALON-KOSONG-PC2', name: 'Galon Kosong Cetakan Baru 19 L (Demo)', type: 'galon', price: 55000, unit: 'per galon', description: 'Contoh galon kosong cetakan baru.', category: 'galon-kosong', stock: 30, promoPrice: 52000, weight: 1200, imageUrl: '/images/products/galon-kosong.svg', delivery: 'keduanya' },
  { key: 'TUTUP-GALON', name: 'Tutup Galon Anti Bocor (Demo)', type: 'galon', price: 3000, unit: 'per buah', description: 'Contoh tutup galon untuk pengemasan isi ulang.', category: 'perlengkapan-depot', stock: 500, promoPrice: null, weight: 30, imageUrl: '/images/products/perlengkapan-depot.svg', delivery: 'keduanya' },
  { key: 'SEGEL-GALON', name: 'Segel Galon Sekali Pakai (Demo)', type: 'galon', price: 1500, unit: 'per buah', description: 'Contoh segel galon untuk penanganan produk.', category: 'perlengkapan-depot', stock: 1000, promoPrice: null, weight: 10, imageUrl: '/images/products/perlengkapan-depot.svg', delivery: 'keduanya' },
  { key: 'KERAN-GALON', name: 'Keran Galon Aliran Cepat (Demo)', type: 'galon', price: 20000, unit: 'per buah', description: 'Contoh keran galon untuk dispenser tanpa pompa.', category: 'perlengkapan-depot', stock: 80, promoPrice: 18000, weight: 180, imageUrl: '/images/products/perlengkapan-depot.svg', delivery: 'keduanya' },
  { key: 'BERSIH-GALON', name: 'Perlengkapan Sikat dan Tisu Galon (Demo)', type: 'galon', price: 35000, unit: 'per paket', description: 'Contoh paket alat pembersih galon depot.', category: 'perlengkapan-depot', stock: 60, promoPrice: null, weight: 500, imageUrl: '/images/products/perlengkapan-depot.svg', delivery: 'keduanya' },
  { key: 'DISPENSER-PORTABLE', name: 'Pompa Galon Listrik Portable (Demo)', type: 'galon', price: 85000, unit: 'per unit', description: 'Contoh pompa galon elektrik untuk rumah tangga.', category: 'perlengkapan-depot', stock: 25, promoPrice: 79000, weight: 650, imageUrl: '/images/products/perlengkapan-depot.svg', delivery: 'keduanya' },
  { key: 'LANGGANAN-2MINGGU', name: 'Paket Langganan 2 Minggu (Demo)', type: 'galon', price: 60000, unit: 'per 2 minggu', description: 'Contoh jadwal pengiriman delapan galon selama dua minggu.', category: 'paket-langganan', stock: 35, promoPrice: null, weight: 152000, imageUrl: '/images/products/paket-mingguan.svg', delivery: 'kurir_depot' },
  { key: 'LANGGANAN-TRIWULAN', name: 'Paket Langganan 3 Bulan (Demo)', type: 'galon', price: 320000, unit: 'per 3 bulan', description: 'Contoh paket langganan jangka tiga bulan.', category: 'paket-langganan', stock: 12, promoPrice: 300000, weight: 912000, imageUrl: '/images/products/paket-bulanan.svg', delivery: 'kurir_depot' },
  { key: 'LANGGANAN-KANTOR', name: 'Paket Langganan Kantor Mingguan (Demo)', type: 'galon', price: 90000, unit: 'per minggu', description: 'Contoh paket pengiriman rutin untuk kantor.', category: 'paket-langganan', stock: 25, promoPrice: null, weight: 228000, imageUrl: '/images/products/paket-mingguan.svg', delivery: 'kurir_depot' },
  { key: 'SURVEI-BOR', name: 'Survei Awal Pengeboran (Demo)', type: 'bor', price: 500000, unit: 'per lokasi', description: 'Contoh layanan survei sebelum pengeboran sumur.', category: 'sumur-bor', stock: 10, promoPrice: null, weight: 0, imageUrl: '/images/products/sumur-bor.svg', delivery: 'keduanya' },
  { key: 'BOR-DANGKAL', name: 'Pengeboran Sumur Dangkal (Demo)', type: 'bor', price: 3500000, unit: 'per titik', description: 'Contoh paket pengeboran sumur kedalaman dangkal.', category: 'sumur-bor', stock: 6, promoPrice: null, weight: 0, imageUrl: '/images/products/sumur-bor.svg', delivery: 'keduanya' },
  { key: 'BOR-MENENGAH', name: 'Pengeboran Sumur Menengah (Demo)', type: 'bor', price: 5500000, unit: 'per titik', description: 'Contoh paket pengeboran sumur kedalaman menengah.', category: 'sumur-bor', stock: 5, promoPrice: null, weight: 0, imageUrl: '/images/products/sumur-bor.svg', delivery: 'keduanya' },
  { key: 'BOR-UJI', name: 'Pengeboran + Uji Kualitas Dasar (Demo)', type: 'bor', price: 6200000, unit: 'per titik', description: 'Contoh paket pengeboran dengan uji kualitas dasar.', category: 'sumur-bor', stock: 4, promoPrice: null, weight: 0, imageUrl: '/images/products/sumur-bor.svg', delivery: 'keduanya' },
  { key: 'FILTER-SEDIMEN', name: 'Filter Sedimen Rumah (Demo)', type: 'filter', price: 450000, unit: 'per unit', description: 'Contoh filter sedimen untuk air baku rumah tangga.', category: 'filter-air', stock: 20, promoPrice: null, weight: 0, imageUrl: '/images/products/filter-air.svg', delivery: 'keduanya' },
  { key: 'FILTER-KARBON', name: 'Filter Karbon Aktif (Demo)', type: 'filter', price: 650000, unit: 'per unit', description: 'Contoh filter karbon aktif untuk mengurangi bau.', category: 'filter-air', stock: 18, promoPrice: 620000, weight: 0, imageUrl: '/images/products/filter-air.svg', delivery: 'keduanya' },
  { key: 'FILTER-PK', name: 'Filter Multi Tahap Keluarga (Demo)', type: 'filter', price: 1200000, unit: 'per unit', description: 'Contoh sistem filter multi tahap untuk kebutuhan keluarga.', category: 'filter-air', stock: 10, promoPrice: null, weight: 0, imageUrl: '/images/products/filter-air.svg', delivery: 'keduanya' },
  { key: 'PERAWATAN-FILTER', name: 'Perawatan dan Penggantian Filter (Demo)', type: 'filter', price: 250000, unit: 'per kunjungan', description: 'Contoh layanan perawatan berkala filter air.', category: 'filter-air', stock: 15, promoPrice: null, weight: 0, imageUrl: '/images/products/filter-air.svg', delivery: 'keduanya' }
];

const DEMO_DEPOT_NAME = 'Depot AIR PASTI Sungailiat (Demo)';
const DEMO_DEPOT_ADDRESS = 'Jl. Jenderal Sudirman, Sungailiat (lokasi simulasi)';
const DEMO_CERTIFICATE = 'SIMULASI - BUKAN DOKUMEN RESMI';
const DEMO_IMAGE_MAP = {
  'GALON-19L': '/images/products/galon-19l.svg',
  'MINGGUAN-4-GALON': '/images/products/mingguan-4-galon.svg',
  'BULANAN-16-GALON': '/images/products/bulanan-16-galon.svg',
  'AMDK-600ML': '/images/products/amdk-600ml.svg',
  'SUMUR-BOR': '/images/products/sumur-bor.svg',
  'FILTER-AIR': '/images/products/filter-air.svg',
  'GALON-MINERAL': '/images/products/galon-mineral.svg',
  'GALON-REGULER': '/images/products/galon-reguler.svg',
  'GALON-ANTAR': '/images/products/galon-antar.svg',
  'GALON-PREMIUM': '/images/products/galon-premium.svg',
  'AMDK-GELAS': '/images/products/amdk-gelas.svg',
  'AMDK-330': '/images/products/amdk-330.svg',
  'AMDK-1500': '/images/products/amdk-1500.svg',
  'AMDK-PAKET': '/images/products/amdk-paket.svg',
  'MINERAL-500': '/images/products/mineral-500.svg',
  'MINERAL-330': '/images/products/mineral-330.svg',
  'MINERAL-750': '/images/products/mineral-750.svg',
  'MINERAL-GELAS': '/images/products/mineral-gelas.svg',
  'MINERAL-GALON': '/images/products/mineral-galon.svg',
  'REFILL-15': '/images/products/refill-15.svg',
  'REFILL-19': '/images/products/refill-19.svg',
  'REFILL-BOTOL': '/images/products/refill-botol.svg',
  'REFILL-ANTAR': '/images/products/refill-antar.svg',
  'REFILL-BULK': '/images/products/refill-bulk.svg',
  'GALON-KOSONG-PC': '/images/products/galon-kosong-pc.svg',
  'GALON-KOSONG-BIRU': '/images/products/galon-kosong-biru.svg',
  'GALON-KOSONG-BEKA': '/images/products/galon-kosong-beka.svg',
  'GALON-KOSONG-MINI': '/images/products/galon-kosong-mini.svg',
  'GALON-KOSONG-PC2': '/images/products/galon-kosong-pc2.svg',
  'TUTUP-GALON': '/images/products/tutup-galon.svg',
  'SEGEL-GALON': '/images/products/segel-galon.svg',
  'KERAN-GALON': '/images/products/keran-galon.svg',
  'BERSIH-GALON': '/images/products/bersih-galon.svg',
  'DISPENSER-PORTABLE': '/images/products/dispenser-portable.svg',
  'LANGGANAN-2MINGGU': '/images/products/langganan-2minggu.svg',
  'LANGGANAN-TRIWULAN': '/images/products/langganan-triwulan.svg',
  'LANGGANAN-KANTOR': '/images/products/langganan-kantor.svg',
  'SURVEI-BOR': '/images/products/survei-bor.svg',
  'BOR-DANGKAL': '/images/products/bor-dangkal.svg',
  'BOR-MENENGAH': '/images/products/bor-menengah.svg',
  'BOR-UJI': '/images/products/bor-uji.svg',
  'FILTER-SEDIMEN': '/images/products/filter-sedimen.svg',
  'FILTER-KARBON': '/images/products/filter-karbon.svg',
  'FILTER-PK': '/images/products/filter-pk.svg',
  'PERAWATAN-FILTER': '/images/products/perawatan-filter.svg'
};

function assertLocalDemoEnvironment() {
  const host = (process.env.DB_HOST || 'localhost').toLowerCase();
  const localHosts = ['localhost', '127.0.0.1', '::1'];
  if (!localHosts.includes(host)) {
    throw new Error('Seed demo hanya diizinkan untuk MySQL lokal (localhost/127.0.0.1).');
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Seed demo tidak boleh dijalankan pada NODE_ENV=production.');
  }
  if (process.env.AIR_PASTI_SEED_DEMO !== 'YES') {
    throw new Error('Set AIR_PASTI_SEED_DEMO=YES untuk mengonfirmasi penambahan data demo lokal.');
  }
  if (!process.env.AIR_PASTI_DEMO_PASSWORD || process.env.AIR_PASTI_DEMO_PASSWORD.length < 12) {
    throw new Error('Set AIR_PASTI_DEMO_PASSWORD dengan password minimal 12 karakter.');
  }
}

async function selectOne(connection, sql, values = []) {
  const [rows] = await connection.execute(sql, values);
  return rows[0] || null;
}

async function ensureUser(connection, account, passwordHash) {
  const existing = await selectOne(
    connection,
    'SELECT id_user, full_name, phone_number, role FROM users WHERE email = ? FOR UPDATE',
    [account.email]
  );
  if (existing) {
    if (existing.full_name !== account.fullName || existing.role !== account.role || existing.phone_number !== account.phone) {
      throw new Error(`Akun ${account.email} sudah ada tetapi bukan akun demo yang dibuat seed ini.`);
    }
    await connection.execute(
      'UPDATE users SET password_hash = ?, is_active = 1 WHERE id_user = ?',
      [passwordHash, existing.id_user]
    );
    return existing.id_user;
  }

  const phoneOwner = await selectOne(connection, 'SELECT email FROM users WHERE phone_number = ?', [account.phone]);
  if (phoneOwner) {
    throw new Error(`Nomor telepon demo ${account.phone} sudah digunakan oleh akun lain.`);
  }
  const [result] = await connection.execute(
    'INSERT INTO users (full_name, phone_number, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, ?, 1)',
    [account.fullName, account.phone, account.email, passwordHash, account.role]
  );
  return result.insertId;
}

async function ensureDepot(connection, sellerId) {
  const existing = await selectOne(connection, 'SELECT id_depot, nama_depot FROM depot_penjual WHERE id_user = ? FOR UPDATE', [sellerId]);
  const values = [
    DEMO_DEPOT_NAME,
    'depot_isi_ulang',
    DEMO_DEPOT_ADDRESS,
    'Sungailiat',
    -1.8667,
    106.1167,
    15,
    DEMO_CERTIFICATE,
    DEMO_CERTIFICATE,
    'verified'
  ];
  if (existing) {
    if (existing.nama_depot !== DEMO_DEPOT_NAME) {
      throw new Error('Akun penjual demo telah memiliki profil depot lain; data tidak ditimpa.');
    }
    await connection.execute(
      `UPDATE depot_penjual
       SET nama_depot = ?, jenis_depot = ?, alamat = ?, kecamatan = ?, latitude = ?, longitude = ?,
           radius_maksimal_km = ?, izin_dinkes = ?, sertifikat_halal = ?, status_verifikasi = ?
       WHERE id_depot = ?`,
      [...values, existing.id_depot]
    );
    return existing.id_depot;
  }
  const [result] = await connection.execute(
    `INSERT INTO depot_penjual
      (id_user, nama_depot, jenis_depot, alamat, kecamatan, latitude, longitude,
       radius_maksimal_km, izin_dinkes, sertifikat_halal, status_verifikasi)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [sellerId, ...values]
  );
  return result.insertId;
}

async function ensurePackage(connection, product) {
  const name = `[DEMO ${product.key}] ${product.name}`;
  const description = '';
  const existing = await selectOne(
    connection,
    'SELECT id_paket FROM paket_layanan WHERE nama_paket = ? AND jenis = ? ORDER BY id_paket LIMIT 1 FOR UPDATE',
    [name, product.type]
  );
  if (existing) {
    await connection.execute(
      'UPDATE paket_layanan SET harga = ?, satuan = ?, keterangan = ? WHERE id_paket = ?',
      [product.price, product.unit, description, existing.id_paket]
    );
    return existing.id_paket;
  }
  const [result] = await connection.execute(
    'INSERT INTO paket_layanan (nama_paket, jenis, harga, satuan, keterangan) VALUES (?, ?, ?, ?, ?)',
    [name, product.type, product.price, product.unit, description]
  );
  return result.insertId;
}

async function ensureProduct(connection, depotId, product, packageId) {
  const demoImageUrl = DEMO_IMAGE_MAP[product.key] || product.imageUrl;
  const existing = await selectOne(
    connection,
    'SELECT id_product FROM seller_products WHERE id_depot = ? AND id_paket = ? FOR UPDATE',
    [depotId, packageId]
  );
  const values = [
    product.category,
    demoImageUrl,
    product.weight,
    product.stock,
    product.promoPrice,
    'transfer_bank,qris,e_wallet,cod',
    product.delivery
  ];
  if (existing) {
    await connection.execute(
      `UPDATE seller_products
       SET category = ?, image_url = ?, weight_gram = ?, stock = ?, promo_price = ?,
           payment_methods = ?, delivery_mode = ?, is_active = 1
       WHERE id_product = ?`,
      [...values, existing.id_product]
    );
    return existing.id_product;
  }
  const [result] = await connection.execute(
    `INSERT INTO seller_products
      (id_depot, id_paket, category, image_url, weight_gram, stock, promo_price, payment_methods, delivery_mode, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    [depotId, packageId, ...values]
  );
  return result.insertId;
}

async function ensureAddress(connection, buyerId, address) {
  const existing = await selectOne(
    connection,
    'SELECT id_address FROM customer_addresses WHERE id_user = ? AND label = ? FOR UPDATE',
    [buyerId, address.label]
  );
  const values = [
    address.recipient,
    '081234567803',
    address.address,
    address.kecamatan,
    address.latitude,
    address.longitude,
    address.isDefault ? 1 : 0
  ];
  if (existing) {
    await connection.execute(
      `UPDATE customer_addresses
       SET recipient_name = ?, phone_number = ?, address = ?, kecamatan = ?, latitude = ?, longitude = ?, is_default = ?
       WHERE id_address = ?`,
      [...values, existing.id_address]
    );
    return existing.id_address;
  }
  if (address.isDefault) {
    await connection.execute('UPDATE customer_addresses SET is_default = 0 WHERE id_user = ?', [buyerId]);
  }
  const [result] = await connection.execute(
    `INSERT INTO customer_addresses
      (id_user, label, recipient_name, phone_number, address, kecamatan, latitude, longitude, is_default)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [buyerId, address.label, ...values]
  );
  return result.insertId;
}

async function ensureQualityResult(connection, depotId) {
  const laboratory = 'SIMULASI - BUKAN HASIL UJI RESMI';
  const existing = await selectOne(
    connection,
    'SELECT id_uji FROM uji_kualitas WHERE id_depot = ? AND laboratorium = ? FOR UPDATE',
    [depotId, laboratory]
  );
  if (existing) {
    await connection.execute(
      'UPDATE uji_kualitas SET tanggal_uji = CURDATE(), ph = 7.2, tds = 120, hasil = ? WHERE id_uji = ?',
      ['layak', existing.id_uji]
    );
    return;
  }
  await connection.execute(
    'INSERT INTO uji_kualitas (id_depot, tanggal_uji, ph, tds, hasil, laboratorium) VALUES (?, CURDATE(), 7.2, 120, ?, ?)',
    [depotId, 'layak', laboratory]
  );
}

async function ensureTransaction(connection, order) {
  const existing = await selectOne(
    connection,
    'SELECT id_transaksi, id_user, id_depot FROM transaksi WHERE kode_transaksi = ? FOR UPDATE',
    [order.code]
  );
  if (existing && (Number(existing.id_user) !== order.buyerId || Number(existing.id_depot) !== order.depotId)) {
    throw new Error(`Kode transaksi ${order.code} sudah digunakan transaksi lain.`);
  }
  const values = [
    order.buyerId,
    order.depotId,
    order.packageId,
    order.quantity,
    order.posCustomerId || null,
    order.channel,
    order.paymentMethod,
    order.subtotal,
    order.shipping,
    order.discount,
    order.total,
    order.paymentStatus,
    order.deliveryStatus,
    order.batchCode,
    order.address,
    order.latitude,
    order.longitude,
    order.note
  ];
  if (existing) {
    await connection.execute(
      `UPDATE transaksi
       SET id_user = ?, id_depot = ?, id_paket = ?, jumlah_galon = ?, id_pos_customer = ?,
           sales_channel = ?, metode_bayar = ?, subtotal = ?, ongkir = ?, diskon = ?, total_bayar = ?,
           status_bayar = ?, status_pengiriman = ?, batch_qr_code = ?, alamat_antar = ?,
           latitude_antar = ?, longitude_antar = ?, catatan = ?
       WHERE id_transaksi = ?`,
      [...values, existing.id_transaksi]
    );
    return existing.id_transaksi;
  }
  const [result] = await connection.execute(
    `INSERT INTO transaksi
      (kode_transaksi, id_user, id_depot, id_paket, jumlah_galon, id_pos_customer, sales_channel,
       metode_bayar, subtotal, ongkir, diskon, total_bayar, status_bayar, status_pengiriman,
       batch_qr_code, alamat_antar, latitude_antar, longitude_antar, catatan)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [order.code, ...values]
  );
  return result.insertId;
}

async function ensureVoucher(connection, depotId) {
  const code = 'DEMOAIRHEMAT';
  const existing = await selectOne(connection, 'SELECT id_voucher, id_depot FROM vouchers WHERE code = ? FOR UPDATE', [code]);
  if (existing && Number(existing.id_depot) !== depotId) {
    throw new Error(`Voucher ${code} telah digunakan di luar seed demo.`);
  }
  const startsAt = new Date(Date.now() - 86400000);
  const endsAt = new Date(Date.now() + 90 * 86400000);
  if (existing) {
    await connection.execute(
      'UPDATE vouchers SET discount_type = ?, discount_value = 5000, minimum_order = 30000, starts_at = ?, ends_at = ?, is_active = 1 WHERE id_voucher = ?',
      ['fixed', startsAt, endsAt, existing.id_voucher]
    );
    return;
  }
  await connection.execute(
    'INSERT INTO vouchers (id_depot, code, discount_type, discount_value, minimum_order, starts_at, ends_at, is_active) VALUES (?, ?, ?, 5000, 30000, ?, ?, 1)',
    [depotId, code, 'fixed', startsAt, endsAt]
  );
}

async function ensurePosCustomer(connection, sellerId) {
  const phone = '089800100001';
  const existing = await selectOne(
    connection,
    'SELECT id_customer, full_name FROM pos_customers WHERE created_by = ? AND phone_number = ? FOR UPDATE',
    [sellerId, phone]
  );
  if (existing) {
    if (existing.full_name !== 'Pelanggan Walk-in Demo') {
      throw new Error('Nomor pelanggan POS demo sudah digunakan data lain.');
    }
    return existing.id_customer;
  }
  const [result] = await connection.execute(
    'INSERT INTO pos_customers (created_by, full_name, phone_number, address) VALUES (?, ?, ?, ?)',
    [sellerId, 'Pelanggan Walk-in Demo', phone, DEMO_DEPOT_ADDRESS]
  );
  return result.insertId;
}

async function ensureGeospatialData(connection) {
  const priorities = [
    {
      name: '[DEMO] Sungailiat - Air Ruai',
      kecamatan: 'Sungailiat',
      kabupaten: 'Bangka',
      lat: -1.8700,
      lng: 106.1200,
      level: 'berat',
      homes: 85,
      note: 'Data simulasi untuk uji tampilan peta; bukan laporan resmi.'
    },
    {
      name: '[DEMO] Merawang - Air Anyir',
      kecamatan: 'Merawang',
      kabupaten: 'Bangka',
      lat: -1.9540,
      lng: 106.1340,
      level: 'sedang',
      homes: 32,
      note: 'Data simulasi untuk uji tampilan peta; bukan laporan resmi.'
    },
    {
      name: '[DEMO] Desa Terak',
      kecamatan: 'Simpang Katis',
      kabupaten: 'Bangka Tengah',
      lat: -2.1746,
      lng: 106.0780,
      level: 'ringan',
      homes: 14,
      note: 'Data simulasi untuk uji tampilan peta; bukan laporan resmi.'
    }
  ];
  const priorityIds = {};
  for (const point of priorities) {
    const existing = await selectOne(
      connection,
      'SELECT id_titik FROM titik_prioritas WHERE nama_lokasi = ? AND kecamatan = ? FOR UPDATE',
      [point.name, point.kecamatan]
    );
    if (existing) {
      await connection.execute(
        `UPDATE titik_prioritas SET kabupaten = ?, latitude = ?, longitude = ?, tingkat_krisis = ?,
         jumlah_rumah_terdampak = ?, status_verifikasi = 'sudah', keterangan = ? WHERE id_titik = ?`,
        [point.kabupaten, point.lat, point.lng, point.level, point.homes, point.note, existing.id_titik]
      );
      priorityIds[point.name] = existing.id_titik;
    } else {
      const [result] = await connection.execute(
        `INSERT INTO titik_prioritas
          (nama_lokasi, kecamatan, kabupaten, latitude, longitude, tingkat_krisis,
           jumlah_rumah_terdampak, status_verifikasi, keterangan)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'sudah', ?)`,
        [point.name, point.kecamatan, point.kabupaten, point.lat, point.lng, point.level, point.homes, point.note]
      );
      priorityIds[point.name] = result.insertId;
    }
  }

  const sources = [
    {
      name: '[DEMO] Sumur Komunal Sungailiat',
      point: '[DEMO] Sungailiat - Air Ruai',
      lat: -1.8692,
      lng: 106.1188,
      type: 'sumur_bor',
      depth: 24,
      quality: 'layak',
      flow: 0.8
    },
    {
      name: '[DEMO] Kolong Air Anyir',
      point: '[DEMO] Merawang - Air Anyir',
      lat: -1.9530,
      lng: 106.1325,
      type: 'kolong',
      depth: null,
      quality: 'perlu_olah',
      flow: null
    }
  ];
  for (const source of sources) {
    const existing = await selectOne(connection, 'SELECT id_sumber FROM sumber_air WHERE nama_sumber = ? FOR UPDATE', [source.name]);
    const values = [
      priorityIds[source.point],
      source.lat,
      source.lng,
      source.type,
      source.depth,
      source.quality,
      source.flow
    ];
    if (existing) {
      await connection.execute(
        `UPDATE sumber_air SET id_titik = ?, latitude = ?, longitude = ?, jenis = ?, kedalaman_meter = ?,
         kualitas_air = ?, debit_liter_per_detik = ? WHERE id_sumber = ?`,
        [...values, existing.id_sumber]
      );
    } else {
      await connection.execute(
        `INSERT INTO sumber_air
          (id_titik, nama_sumber, latitude, longitude, jenis, kedalaman_meter, kualitas_air, debit_liter_per_detik)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [values[0], source.name, ...values.slice(1)]
      );
    }
  }
  return priorityIds;
}

async function ensureCrisisReport(connection, report) {
  const existing = await selectOne(
    connection,
    'SELECT id_laporan FROM laporan_krisis_warga WHERE nama_pelapor = ? AND lokasi_nama = ? FOR UPDATE',
    [report.name, report.location]
  );
  const values = [
    report.kecamatan,
    report.latitude,
    report.longitude,
    report.condition,
    report.description,
    report.status
  ];
  if (existing) {
    await connection.execute(
      `UPDATE laporan_krisis_warga
       SET no_telepon = ?, kecamatan = ?, latitude = ?, longitude = ?,
           kondisi_air = ?, deskripsi = ?, status_verifikasi = ?
       WHERE id_laporan = ?`,
      [report.phone, ...values, existing.id_laporan]
    );
    return;
  }
  await connection.execute(
    `INSERT INTO laporan_krisis_warga
      (nama_pelapor, no_telepon, lokasi_nama, kecamatan, latitude, longitude,
       kondisi_air, deskripsi, status_verifikasi)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [report.name, report.phone, report.location, ...values]
  );
}

async function ensureLegacySubscription(connection, packageId, priorityId) {
  const name = '[DEMO] Rahma Utiya - Pelanggan Langganan';
  let customer = await selectOne(connection, 'SELECT id_pelanggan FROM pelanggan WHERE nama = ? FOR UPDATE', [name]);
  if (!customer) {
    const [result] = await connection.execute(
      `INSERT INTO pelanggan
        (nama, id_titik, alamat, latitude, longitude, paket_langganan, status_aktif)
       VALUES (?, ?, ?, -1.8700, 106.1200, 'mingguan', 1)`,
      [name, priorityId, DEMO_DEPOT_ADDRESS]
    );
    customer = { id_pelanggan: result.insertId };
  }
  const subscription = await selectOne(
    connection,
    "SELECT id_langganan FROM langganan WHERE id_pelanggan = ? AND id_paket = ? AND status = 'aktif' FOR UPDATE",
    [customer.id_pelanggan, packageId]
  );
  if (!subscription) {
    await connection.execute(
      `INSERT INTO langganan (id_pelanggan, id_paket, tanggal_mulai, status, catatan)
       VALUES (?, ?, CURDATE(), 'aktif', 'SIMULASI - contoh langganan mingguan')`,
      [customer.id_pelanggan, packageId]
    );
  }
  const today = new Date().toISOString().slice(0, 10);
  const delivery = await selectOne(
    connection,
    'SELECT id_kirim FROM pengiriman WHERE id_pelanggan = ? AND tanggal_kirim = ? AND jumlah_galon = 4 FOR UPDATE',
    [customer.id_pelanggan, today]
  );
  if (!delivery) {
    await connection.execute(
      `INSERT INTO pengiriman (id_pelanggan, tanggal_kirim, jumlah_galon, status)
       VALUES (?, ?, 4, 'terkirim')`,
      [customer.id_pelanggan, today]
    );
  }
  return customer.id_pelanggan;
}

async function seedDemo() {
  assertLocalDemoEnvironment();
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'air_pasti'
  });

  try {
    await connection.beginTransaction();
    const passwordHash = await bcrypt.hash(process.env.AIR_PASTI_DEMO_PASSWORD, 10);
    const accountIds = {};
    for (const account of DEMO_ACCOUNTS) {
      accountIds[account.role] = await ensureUser(connection, account, passwordHash);
    }

    const depotId = await ensureDepot(connection, accountIds.penjual);
    const packageIds = {};
    const productIds = {};
    for (const product of PRODUCTS) {
      const packageId = await ensurePackage(connection, product);
      packageIds[product.key] = packageId;
      productIds[product.key] = await ensureProduct(connection, depotId, product, packageId);
    }

    await ensureQualityResult(connection, depotId);
    for (const address of [
      {
        label: 'Rumah Demo',
        recipient: 'Rahma Utiya - Pembeli Demo',
        address: 'Perumahan Air Ruai, Sungailiat (lokasi simulasi)',
        kecamatan: 'Sungailiat',
        latitude: -1.8700,
        longitude: 106.1200,
        isDefault: true
      },
      {
        label: 'Kantor Demo',
        recipient: 'Rahma Utiya - Pembeli Demo',
        address: 'Jl. Jenderal Sudirman, Sungailiat (lokasi simulasi)',
        kecamatan: 'Sungailiat',
        latitude: -1.8667,
        longitude: 106.1167,
        isDefault: false
      }
    ]) {
      await ensureAddress(connection, accountIds.pembeli, address);
    }

    const firstOrderId = await ensureTransaction(connection, {
      code: 'DEMO-AP-PAID-001',
      buyerId: accountIds.pembeli,
      depotId,
      packageId: packageIds['GALON-19L'],
      quantity: 2,
      channel: 'online',
      paymentMethod: 'cod',
      subtotal: 16000,
      shipping: 5000,
      discount: 0,
      total: 21000,
      paymentStatus: 'lunas',
      deliveryStatus: 'selesai',
      batchCode: 'DEMO-BATCH-AP-001',
      address: 'Perumahan Air Ruai, Sungailiat (lokasi simulasi)',
      latitude: -1.8700,
      longitude: 106.1200,
      note: 'Pesanan demo selesai; data transaksi simulasi.'
    });
    await ensureTransaction(connection, {
      code: 'DEMO-AP-WAITING-001',
      buyerId: accountIds.pembeli,
      depotId,
      packageId: packageIds['MINGGUAN-4-GALON'],
      quantity: 1,
      channel: 'online',
      paymentMethod: 'transfer_bank',
      subtotal: 30000,
      shipping: 5000,
      discount: 0,
      total: 35000,
      paymentStatus: 'menunggu_bukti',
      deliveryStatus: 'menunggu',
      batchCode: 'DEMO-BATCH-AP-002',
      address: 'Jl. Jenderal Sudirman, Sungailiat (lokasi simulasi)',
      latitude: -1.8667,
      longitude: 106.1167,
      note: 'Contoh pesanan menunggu unggahan bukti pembayaran.'
    });

    const [review] = await connection.execute('SELECT id_review, id_user FROM product_reviews WHERE id_transaksi = ?', [firstOrderId]);
    if (review.length && Number(review[0].id_user) !== accountIds.pembeli) {
      throw new Error('Transaksi demo telah memiliki ulasan milik akun lain.');
    }
    if (!review.length) {
      await connection.execute(
        'INSERT INTO product_reviews (id_transaksi, id_user, id_depot, rating, review) VALUES (?, ?, ?, 5, ?)',
        [firstOrderId, accountIds.pembeli, depotId, 'Contoh ulasan demo: pengantaran tepat waktu.']
      );
    }
    await connection.execute(
      'INSERT IGNORE INTO wishlists (id_user, id_product) VALUES (?, ?)',
      [accountIds.pembeli, productIds['GALON-19L']]
    );

    const voucherCode = 'DEMOAIRHEMAT';
    await ensureVoucher(connection, depotId);
    const posCustomerId = await ensurePosCustomer(connection, accountIds.penjual);
    await ensureTransaction(connection, {
      code: 'DEMO-AP-POS-001',
      buyerId: accountIds.penjual,
      depotId,
      packageId: packageIds['GALON-19L'],
      quantity: 1,
      posCustomerId,
      channel: 'pos',
      paymentMethod: 'tunai',
      subtotal: 8000,
      shipping: 0,
      discount: 0,
      total: 8000,
      paymentStatus: 'lunas',
      deliveryStatus: 'selesai',
      batchCode: 'DEMO-BATCH-POS-001',
      address: 'Transaksi langsung di depot demo',
      latitude: -1.8667,
      longitude: 106.1167,
      note: 'Contoh transaksi POS; data simulasi.'
    });

    const priorityIds = await ensureGeospatialData(connection);
    await ensureCrisisReport(connection, {
      name: '[DEMO] Warga Sungailiat',
      phone: '081234567803',
      location: '[DEMO] Air Ruai, Sungailiat',
      kecamatan: 'Sungailiat',
      latitude: -1.8700,
      longitude: 106.1200,
      condition: 'surut_parah',
      description: 'Contoh laporan warga untuk uji alur verifikasi; bukan laporan faktual.',
      status: 'menunggu'
    });
    await ensureCrisisReport(connection, {
      name: '[DEMO] Warga Merawang',
      phone: '081234567803',
      location: '[DEMO] Air Anyir, Merawang',
      kecamatan: 'Merawang',
      latitude: -1.9540,
      longitude: 106.1340,
      condition: 'kering_total',
      description: 'Contoh laporan yang sudah ditinjau untuk demonstrasi dashboard admin.',
      status: 'terverifikasi'
    });

    await ensureLegacySubscription(
      connection,
      packageIds['MINGGUAN-4-GALON'],
      priorityIds['[DEMO] Sungailiat - Air Ruai']
    );

    const survey = await selectOne(
      connection,
      'SELECT id_survei FROM survei_bor WHERE nama_pemohon = ? AND alamat_lengkap = ? FOR UPDATE',
      ['[DEMO] Rahma Utiya', 'Perumahan Air Ruai, Sungailiat (lokasi simulasi)']
    );
    if (!survey) {
      await connection.execute(
        `INSERT INTO survei_bor
          (nama_pemohon, no_hp, jenis_layanan, alamat_lengkap, catatan, status)
         VALUES (?, ?, 'bor_rumah', ?, ?, 'menunggu_jadwal')`,
        [
          '[DEMO] Rahma Utiya',
          '081234567803',
          'Perumahan Air Ruai, Sungailiat (lokasi simulasi)',
          'Contoh permohonan survei sumur bor.'
        ]
      );
    }

    const chatMessage = 'Pesan demo AIR PASTI: apakah jadwal antar tersedia hari ini?';
    const existingChat = await selectOne(
      connection,
      'SELECT id_message FROM chat_messages WHERE id_buyer = ? AND id_seller = ? AND sender_id = ? AND message = ?',
      [accountIds.pembeli, accountIds.penjual, accountIds.pembeli, chatMessage]
    );
    if (!existingChat) {
      await connection.execute(
        'INSERT INTO chat_messages (id_buyer, id_seller, sender_id, message) VALUES (?, ?, ?, ?)',
        [accountIds.pembeli, accountIds.penjual, accountIds.pembeli, chatMessage]
      );
    }

    await connection.commit();
    console.log('Seed demo AIR PASTI berhasil. Semua produk, akun, dan data geospasial diberi label DEMO.');
    console.log(`Akun demo: ${DEMO_ACCOUNTS.map((account) => `${account.role}=${account.email}`).join(', ')}`);
    console.log(`Voucher demo aktif: ${voucherCode}`);
    console.log('Password akun tidak dicetak; gunakan AIR_PASTI_DEMO_PASSWORD yang Anda set.');
    console.log('Data depot/uji/krisis adalah simulasi lokal, bukan bukti legalitas atau hasil pemeriksaan resmi.');
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    await connection.end();
  }
}

seedDemo().catch((error) => {
  console.error('Seed demo gagal:', error);
  process.exitCode = 1;
});

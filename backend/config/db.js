const mysql = require('mysql2/promise');
const path = require('path');
const fs = require('fs');

const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'air_pasti',
  port: parseInt(process.env.DB_PORT || '3306'),
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
};

let pool = null;
let isConnectedToMySQL = false;

// In-Memory Database Fallback Lengkap dengan Fitur Baru
const memoryStore = {
  users: [
    {
      id_user: 1,
      full_name: 'Administrator Air Pasti',
      phone_number: '081234567890',
      email: 'admin@airpasti.id',
      // Password: Admin123!
      password_hash: '$2a$10$.SrfkVpR9QgjwUo5zuMMA.RLX1RWkyWKUglU9G13sNHq/5k5aiyga',
      role: 'admin',
      created_at: new Date()
    },
    {
      id_user: 2,
      full_name: 'Pak Rosihan (Depot Rosihan Water)',
      phone_number: '081399887766',
      email: 'rosihan@water.id',
      // Password: Penjual123!
      password_hash: '$2a$10$SFk1/.6zjYZde4yPhKuok.XjK2a6SUAcOPDZ8IsRqXPqhBdddLnAa',
      role: 'penjual',
      created_at: new Date()
    },
    {
      id_user: 3,
      full_name: 'Haji Ridwan (Depot Barokah)',
      phone_number: '081288776655',
      email: 'ridwan@sungailiat.id',
      password_hash: '$2a$10$SFk1/.6zjYZde4yPhKuok.XjK2a6SUAcOPDZ8IsRqXPqhBdddLnAa',
      role: 'penjual',
      created_at: new Date()
    },
    {
      id_user: 4,
      full_name: 'Hery Kurniawan (Warga Sungailiat)',
      phone_number: '085211223344',
      email: 'hery@gmail.com',
      // Password: Pembeli123!
      password_hash: '$2a$10$sJhmwqjwPBsVqni/enS9/eKDneFlmRcTjtI3mkvLfIxRQ1QkaCLSa',
      role: 'pembeli',
      created_at: new Date()
    },
    {
      id_user: 5,
      full_name: 'Bang Rahmat (Kurir Depot Sungailiat)',
      phone_number: '085388990011',
      email: 'kurir@airpasti.id',
      // Password: Kurir123!
      password_hash: '$2a$10$UJbGOmvILXMw8GzPz4NkbuiqQxqNAm..lPC7olfHD3nerpOzfThW6',
      role: 'kurir',
      created_at: new Date()
    }
  ],
  titik_prioritas: [
    {
      id_titik: 1,
      nama_lokasi: 'Desa Terak',
      kecamatan: 'Simpang Katis',
      kabupaten: 'Bangka Tengah',
      latitude: -2.1745800,
      longitude: 106.0779700,
      tingkat_krisis: 'berat',
      jumlah_rumah_terdampak: 150,
      status_verifikasi: 'sudah',
      keterangan: 'Warga ambil air dari sumur tua di hutan >5 bulan'
    },
    {
      id_titik: 2,
      nama_lokasi: 'Desa Nibung',
      kecamatan: 'Puding Besar',
      kabupaten: 'Bangka',
      latitude: -2.0676000,
      longitude: 105.8439000,
      tingkat_krisis: 'berat',
      jumlah_rumah_terdampak: 200,
      status_verifikasi: 'sudah',
      keterangan: 'Sumur & kolong pemandian kering total'
    },
    {
      id_titik: 3,
      nama_lokasi: 'Desa Kemuja',
      kecamatan: 'Mendo Barat',
      kabupaten: 'Bangka',
      latitude: -2.0212760,
      longitude: 106.0086282,
      tingkat_krisis: 'sedang',
      jumlah_rumah_terdampak: 120,
      status_verifikasi: 'sudah',
      keterangan: 'Sumur kering, mandi di kolong bekas tambang'
    },
    {
      id_titik: 4,
      nama_lokasi: 'Sungailiat Kota',
      kecamatan: 'Sungailiat',
      kabupaten: 'Bangka',
      latitude: -1.8667000,
      longitude: 106.1167000,
      tingkat_krisis: 'berat',
      jumlah_rumah_terdampak: 10000,
      status_verifikasi: 'sudah',
      keterangan: 'Pemutusan pasokan dari DAM Pemali & Merawang'
    }
  ],
  depot_penjual: [
    {
      id_depot: 1,
      id_user: 2,
      nama_depot: 'Depot Air Minum Rosihan Water',
      alamat: 'Jl. Girimaya No. 14, Pangkalpinang',
      kecamatan: 'Girimaya',
      latitude: -2.1300000,
      longitude: 106.1100000,
      radius_maksimal_km: 12.0,
      izin_dinkes: 'DINKES/443.5/012/PKP/2026',
      sertifikat_halal: 'ID19110004561234',
      status_verifikasi: 'verified',
      stok_galon: 250,
      rating: 4.95,
      ph_terbaru: 7.40,
      tds_terbaru: 45
    },
    {
      id_depot: 2,
      id_user: 3,
      nama_depot: 'Depot Sehat Barokah Sungailiat',
      alamat: 'Jl. Jenderal Sudirman No. 88, Sungailiat',
      kecamatan: 'Sungailiat',
      latitude: -1.8655000,
      longitude: 106.1152000,
      radius_maksimal_km: 10.0,
      izin_dinkes: 'DINKES/443.5/089/SGL/2026',
      sertifikat_halal: 'ID19110009876543',
      status_verifikasi: 'verified',
      stok_galon: 180,
      rating: 4.90,
      ph_terbaru: 7.20,
      tds_terbaru: 52
    }
  ],
  uji_kualitas: [
    {
      id_uji: 1,
      id_depot: 1,
      tanggal_uji: '2026-10-15',
      ph: 7.40,
      tds: 45,
      hasil: 'layak',
      laboratorium: 'Labkesda Provinsi Kep. Bangka Belitung'
    },
    {
      id_uji: 2,
      id_depot: 2,
      tanggal_uji: '2026-10-20',
      ph: 7.20,
      tds: 52,
      hasil: 'layak',
      laboratorium: 'Balai Pengujian Kesehatan Sungailiat'
    }
  ],
  paket_layanan: [
    {
      id_paket: 1,
      nama_paket: 'Galon Isi Ulang Reguler',
      jenis: 'galon',
      harga: 8000.00,
      satuan: 'per galon',
      keterangan: 'Air minum higienis proses ozonisasi & UV filter'
    },
    {
      id_paket: 2,
      nama_paket: 'Paket Langganan Mingguan (4 Galon)',
      jenis: 'galon',
      harga: 30000.00,
      satuan: 'per minggu',
      keterangan: 'Pengantaran rutin tiap Selasa & Jumat'
    },
    {
      id_paket: 3,
      nama_paket: 'Paket Langganan Bulanan (16 Galon)',
      jenis: 'galon',
      harga: 115000.00,
      satuan: 'per bulan',
      keterangan: 'Gratis ongkir radius 3 km, jadwal fleksibel'
    },
    {
      id_paket: 4,
      nama_paket: 'Pengeboran Sumur Bor Rumah Tangga',
      jenis: 'bor',
      harga: 4500000.00,
      satuan: 'per titik',
      keterangan: 'Kedalaman 25-35 meter include survei geolistrik & uji air'
    },
    {
      id_paket: 5,
      nama_paket: 'Instalasi Filter Air Baku Bersih',
      jenis: 'filter',
      harga: 750000.00,
      satuan: 'per unit',
      keterangan: 'Filter sedimen & karbon aktif untuk air sumur/kolong'
    }
  ],
  transaksi: [
    {
      id_transaksi: 1,
      kode_transaksi: 'TRX-20261113-001',
      id_user: 4,
      id_depot: 2,
      id_paket: 2,
      jumlah_galon: 4,
      tipe_galon: 'tukar_galon',
      biaya_galon_baru: 0.00,
      slot_waktu: 'Pagi (08:00 - 11:00)',
      subtotal: 30000.00,
      ongkir: 6000.00,
      total_bayar: 36000.00,
      metode_bayar: 'transfer_bank',
      bukti_transfer: '/uploads/payments/sample-proof.png',
      status_bayar: 'lunas',
      status_pengiriman: 'diantar',
      id_kurir: 5,
      batch_qr_code: 'AP-SGL-202611-0089',
      rating_rasa: null,
      ulasan_rasa: null,
      alamat_antar: 'Perumahan Graha Arwana Blok C4, Air Ruai, Sungailiat',
      latitude_antar: -1.8700000,
      longitude_antar: 106.1200000,
      catatan: 'Tolong letakkan di teras depan',
      created_at: new Date(Date.now() - 3600000 * 4)
    }
  ],
  laporan_krisis_warga: [
    {
      id_laporan: 1,
      nama_pelapor: 'Ibu Fatimah',
      no_telepon: '081922334455',
      lokasi_nama: 'Gang Cendrawasih, Merawang',
      kecamatan: 'Merawang',
      latitude: -1.9540000,
      longitude: 106.1340000,
      kondisi_air: 'kering_total',
      deskripsi: 'Keran PDAM sudah mati 3 minggu, sumur gali warga sudah keluar lumpur.',
      status_verifikasi: 'terverifikasi',
      created_at: new Date(Date.now() - 86400000)
    }
  ],
  survei_bor: []
};

async function initDatabase() {
  pool = mysql.createPool(dbConfig);
  const conn = await pool.getConnection();
  isConnectedToMySQL = true;
  conn.release();
  console.log('Connected to MySQL database air_pasti on port', dbConfig.port);
}

async function query(sql, params = []) {
  if (!isConnectedToMySQL || !pool) {
    throw new Error('Database connection is not initialized.');
  }
  const [rows] = await pool.query(sql, params);
  return rows;
}

async function transaction(callback) {
  if (!isConnectedToMySQL || !pool) {
    throw new Error('Database connection is not initialized.');
  }
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function closeDatabase() {
  if (pool) {
    await pool.end();
    pool = null;
    isConnectedToMySQL = false;
  }
}

function getDatabaseStatus() {
  return {
    connected: isConnectedToMySQL && pool !== null,
    host: dbConfig.host,
    port: dbConfig.port,
    database: dbConfig.database
  };
}

module.exports = {
  dbConfig,
  initDatabase,
  query,
  transaction,
  closeDatabase,
  getDatabaseStatus,
  memoryStore,
  isConnected: true
};

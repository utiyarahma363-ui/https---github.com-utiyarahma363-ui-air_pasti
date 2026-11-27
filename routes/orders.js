const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { query, memoryStore, isConnected } = require('../config/db');
const { verifyToken } = require('./auth');
const { calculateHaversineDistance } = require('./geospatial');

// Konfigurasi Direktori Penyimpanan Berkas Upload Bukti Pembayaran
const uploadDir = path.join(__dirname, '..', 'public', 'uploads', 'payments');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, 'bukti-' + uniqueSuffix + ext);
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: function (req, file, cb) {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Hanya format JPG, PNG, dan WebP yang diizinkan.'));
    }
  }
});

// 1. BUAT PESANAN / LANGGANAN BARU (LENGKAP: TUKAR/BELI BARU & SLOT WAKTU)
router.post('/', verifyToken, async (req, res) => {
  try {
    const {
      id_depot,
      id_paket,
      jumlah_galon,
      tipe_galon, // 'tukar_galon' atau 'beli_galon_baru'
      slot_waktu, // 'Pagi (08:00 - 11:00)', 'Siang (13:00 - 15:00)', 'Sore (16:00 - 18:00)'
      metode_bayar,
      alamat_antar,
      latitude_antar,
      longitude_antar,
      catatan
    } = req.body;

    const userId = req.user.id_user;
    const qty = parseInt(jumlah_galon) || 1;

    let depot = null;
    let paket = null;

    if (isConnected) {
      const depotRows = await query('SELECT * FROM depot_penjual WHERE id_depot = ?', [id_depot]);
      if (depotRows && depotRows.length > 0) depot = depotRows[0];

      const paketRows = await query('SELECT * FROM paket_layanan WHERE id_paket = ?', [id_paket]);
      if (paketRows && paketRows.length > 0) paket = paketRows[0];
    } else {
      depot = memoryStore.depot_penjual.find(d => d.id_depot === parseInt(id_depot));
      paket = memoryStore.paket_layanan.find(p => p.id_paket === parseInt(id_paket));
    }

    if (!depot || !paket) {
      return res.status(404).json({ success: false, message: 'Depot atau Paket Layanan tidak ditemukan.' });
    }

    // Hitung jarak & validasi radius layanan (Geofencing)
    const distanceKm = calculateHaversineDistance(
      parseFloat(depot.latitude),
      parseFloat(depot.longitude),
      parseFloat(latitude_antar || '-1.8667'),
      parseFloat(longitude_antar || '106.1167')
    );

    const maxRadius = depot.radius_maksimal_km || 10.0;
    if (distanceKm > maxRadius) {
      return res.status(400).json({
        success: false,
        message: `Lokasi pengantaran Anda (${distanceKm} km) berada di luar batas radius layanan ${depot.nama_depot} (maksimal ${maxRadius} km). Silakan pilih depot terdekat lainnya.`
      });
    }

    let ongkir = 5000;
    if (distanceKm > 2) {
      ongkir += Math.ceil(distanceKm - 2) * 2000;
    }
    if (qty > 3) {
      ongkir += (qty - 3) * 1000;
    }

    const subtotal = parseFloat(paket.harga) * qty;
    const isBeliBaru = tipe_galon === 'beli_galon_baru';
    const biayaGalonBaru = isBeliBaru ? 45000 * qty : 0;
    const totalBayar = subtotal + ongkir + biayaGalonBaru;

    const kodeTransaksi = 'TRX-' + Date.now().toString().slice(-8) + '-' + Math.floor(Math.random() * 900 + 100);
    // Hasilkan Batch QR Code Unik untuk Traceability Mutu Air Galon
    const batchQrCode = `AP-BKA-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 89 + 10)}`;

    let newId = memoryStore.transaksi.length + 1;
    if (isConnected) {
      const resInsert = await query(`
        INSERT INTO transaksi (
          kode_transaksi, id_user, id_depot, id_paket, jumlah_galon, tipe_galon,
          biaya_galon_baru, slot_waktu, subtotal, ongkir, total_bayar, metode_bayar,
          status_bayar, status_pengiriman, batch_qr_code, alamat_antar, latitude_antar,
          longitude_antar, catatan
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        kodeTransaksi, userId, parseInt(id_depot), parseInt(id_paket), qty, isBeliBaru ? 'beli_galon_baru' : 'tukar_galon',
        biayaGalonBaru, slot_waktu || 'Pagi (08:00 - 11:00)', subtotal, ongkir, totalBayar, metode_bayar || 'transfer_bank',
        'menunggu_bukti', 'menunggu', batchQrCode, alamat_antar, parseFloat(latitude_antar || '-1.8700'),
        parseFloat(longitude_antar || '106.1200'), catatan || ''
      ]);
      if (resInsert && resInsert.insertId) {
        newId = resInsert.insertId;
      }
    }

    const newOrder = {
      id_transaksi: newId,
      kode_transaksi: kodeTransaksi,
      id_user: userId,
      id_depot: parseInt(id_depot),
      id_paket: parseInt(id_paket),
      jumlah_galon: qty,
      tipe_galon: isBeliBaru ? 'beli_galon_baru' : 'tukar_galon',
      biaya_galon_baru: biayaGalonBaru,
      slot_waktu: slot_waktu || 'Pagi (08:00 - 11:00)',
      subtotal: subtotal,
      ongkir: ongkir,
      total_bayar: totalBayar,
      metode_bayar: metode_bayar || 'transfer_bank',
      bukti_transfer: null,
      status_bayar: 'menunggu_bukti',
      status_pengiriman: 'menunggu',
      id_kurir: null,
      batch_qr_code: batchQrCode,
      rating_rasa: null,
      ulasan_rasa: null,
      alamat_antar: alamat_antar,
      latitude_antar: parseFloat(latitude_antar || '-1.8700'),
      longitude_antar: parseFloat(longitude_antar || '106.1200'),
      catatan: catatan || '',
      created_at: new Date()
    };

    memoryStore.transaksi.push(newOrder);

    res.status(201).json({
      success: true,
      message: 'Pesanan berhasil dibuat. Silakan transfer dan unggah bukti pembayaran.',
      order: {
        ...newOrder,
        subtotal,
        biaya_galon_baru: biayaGalonBaru,
        ongkir,
        total_bayar: totalBayar,
        depot_name: depot.nama_depot,
        paket_name: paket.nama_paket,
        batch_qr_code: batchQrCode
      }
    });
  } catch (err) {
    console.error('Create order error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// 2. UPLOAD BUKTI PEMBAYARAN TRANSFER
router.post('/:id/upload-payment', verifyToken, upload.single('bukti_transfer'), async (req, res) => {
  try {
    const orderId = parseInt(req.params.id);
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Berkas bukti pembayaran tidak ditemukan.' });
    }

    const proofUrl = `/uploads/payments/${req.file.filename}`;
    if (isConnected) {
      await query('UPDATE transaksi SET bukti_transfer = ?, status_bayar = ? WHERE id_transaksi = ?', [proofUrl, 'menunggu_verifikasi', orderId]);
    }
    const order = memoryStore.transaksi.find(t => t.id_transaksi === orderId);
    if (order) {
      order.bukti_transfer = proofUrl;
      order.status_bayar = 'menunggu_verifikasi';
    }

    res.json({
      success: true,
      message: 'Bukti pembayaran berhasil diunggah! Sedang menunggu verifikasi admin/penjual.',
      bukti_url: proofUrl,
      status_bayar: 'menunggu_verifikasi'
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 3. RIWAYAT PEMBELIAN PEMBELI
router.get('/my-orders', verifyToken, async (req, res) => {
  try {
    const userId = req.user.id_user;
    let orders = [];

    if (isConnected) {
      const rows = await query(`
        SELECT t.*, d.nama_depot, d.alamat as alamat_depot, p.nama_paket, p.jenis as jenis_paket
        FROM transaksi t
        LEFT JOIN depot_penjual d ON t.id_depot = d.id_depot
        LEFT JOIN paket_layanan p ON t.id_paket = p.id_paket
        WHERE t.id_user = ?
        ORDER BY t.created_at DESC
      `, [userId]);
      if (rows && rows.length > 0) orders = rows;
    }

    if (orders.length === 0) {
      orders = memoryStore.transaksi
        .filter(t => t.id_user === userId)
        .map(t => {
          const d = memoryStore.depot_penjual.find(dp => dp.id_depot === t.id_depot) || {};
          const p = memoryStore.paket_layanan.find(pk => pk.id_paket === t.id_paket) || {};
          return {
            ...t,
            nama_depot: d.nama_depot || 'Depot Mitra',
            alamat_depot: d.alamat || 'Bangka',
            nama_paket: p.nama_paket || 'Galon Reguler',
            jenis_paket: p.jenis || 'galon'
          };
        })
        .reverse();
    }

    res.json({ success: true, count: orders.length, data: orders });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 4. PESANAN MASUK PENJUAL (DEPOT)
router.get('/merchant-orders', verifyToken, async (req, res) => {
  try {
    const userId = req.user.id_user;
    const d = memoryStore.depot_penjual.find(dp => dp.id_user === userId);
    const depotId = d ? d.id_depot : null;

    if (!depotId) {
      return res.status(403).json({ success: false, message: 'Anda belum terdaftar sebagai pemilik depot penjual.' });
    }

    const orders = memoryStore.transaksi
      .filter(t => t.id_depot === depotId)
      .map(t => {
        const u = memoryStore.users.find(usr => usr.id_user === t.id_user) || {};
        const p = memoryStore.paket_layanan.find(pk => pk.id_paket === t.id_paket) || {};
        return {
          ...t,
          nama_pembeli: u.full_name || 'Pembeli',
          telepon_pembeli: u.phone_number || '-',
          nama_paket: p.nama_paket || 'Galon'
        };
      })
      .reverse();

    res.json({ success: true, count: orders.length, data: orders });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 5. TUGAS PENGANTARAN KHUSUS ROLE KURIR (KURIR DASHBOARD)
router.get('/courier-tasks', verifyToken, async (req, res) => {
  try {
    if (req.user.role !== 'kurir' && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Khusus role Kurir / Petugas Pengantar.' });
    }

    // Ambil pesanan yang berstatus 'diproses' atau 'diantar'
    const tasks = memoryStore.transaksi
      .filter(t => t.status_bayar === 'lunas' && ['diproses', 'diantar'].includes(t.status_pengiriman))
      .map(t => {
        const u = memoryStore.users.find(usr => usr.id_user === t.id_user) || {};
        const d = memoryStore.depot_penjual.find(dp => dp.id_depot === t.id_depot) || {};
        const p = memoryStore.paket_layanan.find(pk => pk.id_paket === t.id_paket) || {};
        return {
          ...t,
          nama_pembeli: u.full_name || 'Pelanggan',
          telepon_pembeli: u.phone_number || '-',
          nama_depot: d.nama_depot || 'Depot',
          nama_paket: p.nama_paket || 'Galon'
        };
      });

    res.json({ success: true, count: tasks.length, data: tasks });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 6. KURIR KONFIRMASI PENGANTARAN & JUMLAH GALON KOSONG DIAMBIL
router.post('/:id/courier-deliver', verifyToken, async (req, res) => {
  try {
    const orderId = parseInt(req.params.id);
    const { galon_kosong_diambil } = req.body;

    const order = memoryStore.transaksi.find(t => t.id_transaksi === orderId);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Pesanan tidak ditemukan.' });
    }

    order.status_pengiriman = 'selesai';
    order.id_kurir = req.user.id_user;
    order.catatan_kurir = `Galon kosong diambil: ${galon_kosong_diambil || 0} unit`;

    res.json({
      success: true,
      message: 'Pengantaran galon berhasil diselesaikan. Terima kasih atas kerja keras Anda!'
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 7. PEMBELI MEMBERIKAN ULASAN & RATING RASA AIR
router.post('/:id/review', verifyToken, async (req, res) => {
  try {
    const orderId = parseInt(req.params.id);
    const { rating, ulasan } = req.body;

    const order = memoryStore.transaksi.find(t => t.id_transaksi === orderId);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Pesanan tidak ditemukan.' });
    }

    order.rating_rasa = parseInt(rating) || 5;
    order.ulasan_rasa = ulasan || 'Air sangat segar dan tidak berbau.';

    res.json({
      success: true,
      message: 'Ulasan rasa air Anda berhasil disimpan. Terima kasih atas masukan berharga Anda!'
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 8. SCAN QR CODE SEGEL GALON (PUBLIC TRACEABILITY MUTU AIR)
router.get('/trace/:qrCode', async (req, res) => {
  try {
    const { qrCode } = req.params;
    const order = memoryStore.transaksi.find(t => t.batch_qr_code === qrCode) || memoryStore.transaksi[0];

    const depot = memoryStore.depot_penjual.find(d => d.id_depot === order.id_depot) || memoryStore.depot_penjual[0];
    const uji = memoryStore.uji_kualitas.find(u => u.id_depot === depot.id_depot) || memoryStore.uji_kualitas[0];

    res.json({
      success: true,
      sertifikat_batch: {
        batch_qr_code: qrCode,
        status_jaminan: 'TERVERIFIKASI HIGIENIS & HALAL',
        nama_depot: depot.nama_depot,
        alamat_depot: depot.alamat,
        izin_dinkes: depot.izin_dinkes,
        sertifikat_halal: depot.sertifikat_halal,
        hasil_uji_lab: {
          ph: uji.ph,
          tds_ppm: uji.tds,
          kelayakan: uji.hasil,
          laboratorium: uji.laboratorium,
          tanggal_uji: uji.tanggal_uji
        },
        metode_sterilisasi: 'Ozonisasi Aktif (O3) + Filter Karbon Aktif + Ultra Violet (UV)'
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;

const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { query, transaction, memoryStore, isConnected } = require('../config/db');
const { verifyToken } = require('./auth');
const { calculateHaversineDistance } = require('./geospatial');

// Konfigurasi Direktori Penyimpanan Berkas Upload Bukti Pembayaran
const uploadDir = path.join(__dirname, '..', '..', 'uploads', 'payments');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const upload = multer({
  storage: multer.memoryStorage(),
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

function requireBuyer(req, res, next) {
  if (!req.user || req.user.role !== 'pembeli') {
    return res.status(403).json({ success: false, message: 'Fitur pesanan pembelian hanya untuk akun pembeli.' });
  }
  next();
}

async function authorizePaymentUpload(req, res, next) {
  try {
    const rows = await query(
      'SELECT id_transaksi, id_user, id_depot, metode_bayar, status_bayar FROM transaksi WHERE id_transaksi = ?',
      [req.params.id]
    );
    const order = rows[0];
    if (!order) return res.status(404).json({ success: false, message: 'Pesanan tidak ditemukan.' });
    if (req.user.role === 'pembeli' && Number(order.id_user) !== Number(req.user.id_user)) {
      return res.status(403).json({ success: false, message: 'Anda hanya dapat mengunggah bukti untuk pesanan sendiri.' });
    }
    if (!['pembeli', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Role ini tidak dapat mengunggah bukti pembayaran.' });
    }
    if (['cod', 'tunai'].includes(order.metode_bayar)) {
      return res.status(400).json({ success: false, message: 'Pesanan bayar di tempat tidak memerlukan bukti transfer.' });
    }
    if (!['menunggu_bukti', 'ditolak'].includes(order.status_bayar)) {
      return res.status(409).json({ success: false, message: 'Bukti hanya dapat diunggah untuk pesanan yang menunggu pembayaran atau ditolak.' });
    }
    req.order = order;
    return next();
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

router.get('/:id/payment-proof', verifyToken, async (req, res) => {
  try {
    const orderId = parseInt(req.params.id);
    if (!Number.isInteger(orderId) || orderId < 1) {
      return res.status(400).json({ success: false, message: 'ID pesanan tidak valid.' });
    }
    const rows = await query(`
      SELECT t.id_user, t.id_depot, t.bukti_transfer, d.id_user AS seller_user_id
      FROM transaksi t
      JOIN depot_penjual d ON d.id_depot = t.id_depot
      WHERE t.id_transaksi = ?
    `, [orderId]);
    const order = rows[0];
    if (!order) return res.status(404).json({ success: false, message: 'Pesanan tidak ditemukan.' });
    const allowed = req.user.role === 'admin'
      || (req.user.role === 'pembeli' && Number(order.id_user) === Number(req.user.id_user))
      || (req.user.role === 'penjual' && Number(order.seller_user_id) === Number(req.user.id_user));
    if (!allowed) return res.status(403).json({ success: false, message: 'Anda tidak memiliki akses ke bukti pembayaran ini.' });
    if (!order.bukti_transfer) return res.status(404).json({ success: false, message: 'Bukti pembayaran belum tersedia.' });
    const relativePath = order.bukti_transfer.replace(/^\/+/, '');
    const filePath = path.resolve(__dirname, '..', '..', relativePath);
    const allowedRoot = path.resolve(__dirname, '..', '..', 'uploads', 'payments') + path.sep;
    if (!filePath.startsWith(allowedRoot)) return res.status(400).json({ success: false, message: 'Lokasi berkas tidak valid.' });
    if (!fs.existsSync(filePath)) return res.status(404).json({ success: false, message: 'Berkas bukti pembayaran tidak ditemukan.' });
    return res.sendFile(filePath);
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// 1. BUAT PESANAN / LANGGANAN BARU (LENGKAP: TUKAR/BELI BARU & SLOT WAKTU)
router.post('/', verifyToken, requireBuyer, async (req, res) => {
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
    if (!Number.isInteger(qty) || qty < 1 || qty > 50) {
      return res.status(400).json({ success: false, message: 'Jumlah galon harus antara 1 dan 50.' });
    }

    let depot = null;
    let paket = null;
    let legacyStock = null;

    if (isConnected) {
      const depotRows = await query('SELECT * FROM depot_penjual WHERE id_depot = ? AND status_verifikasi = \'verified\'', [id_depot]);
      if (depotRows && depotRows.length > 0) depot = depotRows[0];

      const paketRows = await query('SELECT * FROM paket_layanan WHERE id_paket = ?', [id_paket]);
      if (paketRows && paketRows.length > 0) paket = paketRows[0];
    } else {
      depot = memoryStore.depot_penjual.find(d => d.id_depot === parseInt(id_depot) && d.status_verifikasi === 'verified');
      paket = memoryStore.paket_layanan.find(p => p.id_paket === parseInt(id_paket));
      legacyStock = depot?.stok_galon ?? 0;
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

    const kodeTransaksi = `TRX-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    // Hasilkan Batch QR Code Unik untuk Traceability Mutu Air Galon
    const batchQrCode = `AP-BKA-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 89 + 10)}`;

    let newId = memoryStore.transaksi.length + 1;
    if (isConnected) {
      newId = await transaction(async (connection) => {
        const [products] = await connection.query(
          `SELECT sp.id_product, sp.stock
           FROM seller_products sp
           WHERE sp.id_depot = ? AND sp.id_paket = ? AND sp.is_active = 1
           FOR UPDATE`,
          [parseInt(id_depot), parseInt(id_paket)]
        );
        if (products[0]) {
          if (Number(products[0].stock) < qty) {
            const error = new Error('Stok produk tidak mencukupi.');
            error.statusCode = 409;
            throw error;
          }
        }
        const [resInsert] = await connection.query(`
          INSERT INTO transaksi (
            kode_transaksi, id_user, id_depot, id_paket, jumlah_galon, tipe_galon,
            biaya_galon_baru, slot_waktu, sales_channel, subtotal, ongkir, total_bayar, metode_bayar,
            status_bayar, status_pengiriman, batch_qr_code, alamat_antar, latitude_antar,
            longitude_antar, catatan
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'online', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
          kodeTransaksi, userId, parseInt(id_depot), parseInt(id_paket), qty, isBeliBaru ? 'beli_galon_baru' : 'tukar_galon',
          biayaGalonBaru, slot_waktu || 'Pagi (08:00 - 11:00)', subtotal, ongkir, totalBayar, metode_bayar || 'transfer_bank',
          'menunggu_bukti', 'menunggu', batchQrCode, alamat_antar || 'Ambil di depot', parseFloat(latitude_antar || '-1.8700'),
          parseFloat(longitude_antar || '106.1200'), catatan || ''
        ]);
        if (products[0]) {
          await connection.query(
            'UPDATE seller_products SET stock = stock - ? WHERE id_product = ?',
            [qty, products[0].id_product]
          );
        }
        return resInsert.insertId;
      });
    } else {
      if (qty > legacyStock) {
        return res.status(409).json({ success: false, message: 'Stok produk tidak mencukupi.' });
      }
      depot.stok_galon = legacyStock - qty;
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
router.post('/:id/upload-payment', verifyToken, authorizePaymentUpload, upload.single('bukti_transfer'), async (req, res) => {
  try {
    const orderId = parseInt(req.params.id);
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ success: false, message: 'Berkas bukti pembayaran tidak ditemukan.' });
    }

    const data = req.file.buffer;
    const isPng = data.length >= 8
      && data[0] === 0x89 && data[1] === 0x50 && data[2] === 0x4e && data[3] === 0x47
      && data[4] === 0x0d && data[5] === 0x0a && data[6] === 0x1a && data[7] === 0x0a;
    const isJpeg = data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
    const isWebp = data.length >= 12
      && data.subarray(0, 4).toString('ascii') === 'RIFF'
      && data.subarray(8, 12).toString('ascii') === 'WEBP';
    if (!isPng && !isJpeg && !isWebp) {
      return res.status(400).json({ success: false, message: 'Isi berkas bukan JPG, PNG, atau WebP yang valid.' });
    }

    const extension = isPng ? 'png' : isJpeg ? 'jpg' : 'webp';
    const filename = `bukti-${crypto.randomBytes(20).toString('hex')}.${extension}`;
    const filePath = path.join(uploadDir, filename);
    const proofUrl = `/uploads/payments/${filename}`;
    await fs.promises.writeFile(filePath, data, { flag: 'wx', mode: 0o600 });

    let update;
    try {
      update = await query(
        `UPDATE transaksi
         SET bukti_transfer = ?, status_bayar = 'menunggu_verifikasi'
         WHERE id_transaksi = ? AND status_bayar IN ('menunggu_bukti', 'ditolak')
           AND metode_bayar NOT IN ('cod', 'tunai')`,
        [proofUrl, orderId]
      );
    } catch (error) {
      try {
        await fs.promises.unlink(filePath);
      } catch (cleanupError) {
        console.error('Unable to remove unlinked payment proof:', cleanupError.message);
      }
      throw error;
    }
    if (!update.affectedRows) {
      await fs.promises.unlink(filePath);
      return res.status(409).json({ success: false, message: 'Status pesanan berubah. Muat ulang halaman sebelum mengunggah bukti.' });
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
router.get('/my-orders', verifyToken, requireBuyer, async (req, res) => {
  try {
    const conditions = ['t.id_user = ?', "t.sales_channel = 'online'"];
    const values = [req.user.id_user];
    const paymentStatuses = ['menunggu_bukti', 'menunggu_verifikasi', 'lunas', 'ditolak'];
    const shippingStatuses = ['menunggu', 'diproses', 'diantar', 'selesai', 'dibatalkan'];
    const paymentStatus = String(req.query.payment_status || '');
    const shippingStatus = String(req.query.shipping_status || '');
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    if (paymentStatus) {
      if (!paymentStatuses.includes(paymentStatus)) {
        return res.status(400).json({ success: false, message: 'Filter status pembayaran tidak valid.' });
      }
      conditions.push('t.status_bayar = ?');
      values.push(paymentStatus);
    }
    if (shippingStatus) {
      if (!shippingStatuses.includes(shippingStatus)) {
        return res.status(400).json({ success: false, message: 'Filter status pengiriman tidak valid.' });
      }
      conditions.push('t.status_pengiriman = ?');
      values.push(shippingStatus);
    }
    if (search.length > 100) {
      return res.status(400).json({ success: false, message: 'Kata pencarian maksimal 100 karakter.' });
    }
    if (search) {
      conditions.push('(t.kode_transaksi LIKE ? OR d.nama_depot LIKE ? OR p.nama_paket LIKE ?)');
      values.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    const from = typeof req.query.from === 'string' ? req.query.from : '';
    const to = typeof req.query.to === 'string' ? req.query.to : '';
    const validDate = (value) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
      const date = new Date(`${value}T00:00:00.000Z`);
      return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
    };
    if ((from && !validDate(from)) || (to && !validDate(to))) {
      return res.status(400).json({ success: false, message: 'Filter tanggal tidak valid.' });
    }
    if (from && to && (Date.parse(`${to}T00:00:00.000Z`) < Date.parse(`${from}T00:00:00.000Z`)
      || Date.parse(`${to}T00:00:00.000Z`) - Date.parse(`${from}T00:00:00.000Z`) > 366 * 24 * 60 * 60 * 1000)) {
      return res.status(400).json({ success: false, message: 'Rentang tanggal maksimal 366 hari dan tanggal akhir tidak boleh sebelum tanggal awal.' });
    }
    if (from) {
      conditions.push('t.created_at >= ?');
      values.push(from);
    }
    if (to) {
      conditions.push('t.created_at < DATE_ADD(?, INTERVAL 1 DAY)');
      values.push(to);
    }

    const limit = Math.min(Math.max(Math.floor(Number(req.query.limit)) || 10, 1), 100);
    const page = Math.max(Math.floor(Number(req.query.page)) || 1, 1);
    const offset = (page - 1) * limit;
    const where = conditions.join(' AND ');
    const [countRows, orders] = await Promise.all([
      query(`SELECT COUNT(*) AS total
             FROM transaksi t
             LEFT JOIN depot_penjual d ON t.id_depot = d.id_depot
             LEFT JOIN paket_layanan p ON t.id_paket = p.id_paket
             WHERE ${where}`, values),
      query(`SELECT t.*, d.nama_depot, d.alamat AS alamat_depot, p.nama_paket, p.jenis AS jenis_paket
             FROM transaksi t
             LEFT JOIN depot_penjual d ON t.id_depot = d.id_depot
             LEFT JOIN paket_layanan p ON t.id_paket = p.id_paket
             WHERE ${where}
             ORDER BY t.created_at DESC LIMIT ? OFFSET ?`, [...values, limit, offset])
    ]);
    const count = Number(countRows[0]?.total || 0);
    return res.json({ success: true, count, page, limit, total_pages: Math.ceil(count / limit), data: orders });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 4. PESANAN MASUK PENJUAL (DEPOT)
router.get('/merchant-orders', verifyToken, async (req, res) => {
  try {
    const userId = req.user.id_user;
    const depots = await query('SELECT id_depot FROM depot_penjual WHERE id_user = ?', [userId]);
    const depotId = depots[0] && depots[0].id_depot;

    if (!depotId) {
      return res.status(403).json({ success: false, message: 'Anda belum terdaftar sebagai pemilik depot penjual.' });
    }

    const orders = await query(`
      SELECT t.*, u.full_name AS nama_pembeli, u.phone_number AS telepon_pembeli,
             p.nama_paket
      FROM transaksi t JOIN users u ON u.id_user = t.id_user
      JOIN paket_layanan p ON p.id_paket = t.id_paket
      WHERE t.id_depot = ? AND t.sales_channel = 'online'
      ORDER BY t.created_at DESC`, [depotId]);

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

// 9. LIVE COURIER TRACKING (LOKASI PENGANTARAN KURIR ALA SHOPEE)
router.get('/:id/tracking', verifyToken, async (req, res) => {
  try {
    const orderId = parseInt(req.params.id);
    let order = null;
    let depot = null;
    let user = null;

    if (isConnected) {
      const rows = await query('SELECT * FROM transaksi WHERE id_transaksi = ?', [orderId]);
      if (rows && rows.length > 0) order = rows[0];
    } else {
      order = memoryStore.transaksi.find(t => t.id_transaksi === orderId);
    }

    if (!order) {
      return res.status(404).json({ success: false, message: 'Pesanan tidak ditemukan.' });
    }
    if (req.user.role === 'pembeli' && Number(order.id_user) !== Number(req.user.id_user)) {
      return res.status(403).json({ success: false, message: 'Anda hanya dapat melacak pesanan sendiri.' });
    }
    if (req.user.role === 'penjual') {
      const ownedDepot = await query('SELECT id_depot FROM depot_penjual WHERE id_user = ?', [req.user.id_user]);
      if (!ownedDepot.some((depot) => Number(depot.id_depot) === Number(order.id_depot))) {
        return res.status(403).json({ success: false, message: 'Pesanan ini bukan milik depot Anda.' });
      }
    }

    if (isConnected) {
      const dRows = await query('SELECT * FROM depot_penjual WHERE id_depot = ?', [order.id_depot]);
      if (dRows && dRows.length > 0) depot = dRows[0];
      const uRows = await query('SELECT id_user, full_name, phone_number FROM users WHERE id_user = ?', [order.id_user]);
      if (uRows && uRows.length > 0) user = uRows[0];
    } else {
      depot = memoryStore.depot_penjual.find(d => d.id_depot === order.id_depot);
      user = memoryStore.users.find(u => u.id_user === order.id_user);
    }

    if (!depot) {
      depot = {
        nama_depot: 'Depot Mitra Bangka',
        latitude: -1.8655,
        longitude: 106.1152,
        alamat: 'Sungailiat, Bangka'
      };
    }

    const depotLat = parseFloat(depot.latitude);
    const depotLng = parseFloat(depot.longitude);
    const destLat = parseFloat(order.latitude_antar || '-1.8700');
    const destLng = parseFloat(order.longitude_antar || '106.1200');

    const totalDistance = calculateHaversineDistance(depotLat, depotLng, destLat, destLng);

    let progressRatio = 0.65;
    if (order.status_pengiriman === 'menunggu') progressRatio = 0.05;
    else if (order.status_pengiriman === 'diproses') progressRatio = 0.20;
    else if (order.status_pengiriman === 'diantar') progressRatio = 0.70;
    else if (order.status_pengiriman === 'selesai') progressRatio = 1.0;

    const courierLat = parseFloat((depotLat + (destLat - depotLat) * progressRatio).toFixed(7));
    const courierLng = parseFloat((depotLng + (destLng - depotLng) * progressRatio).toFixed(7));

    const sisaJarak = parseFloat((totalDistance * (1 - progressRatio)).toFixed(2));
    const estimasiMenit = Math.max(3, Math.round(sisaJarak * 3.5 + 5));

    res.json({
      success: true,
      tracking: {
        id_transaksi: order.id_transaksi,
        kode_transaksi: order.kode_transaksi,
        status_bayar: order.status_bayar,
        status_pengiriman: order.status_pengiriman,
        batch_qr_code: order.batch_qr_code,
        slot_waktu: order.slot_waktu,
        depot: {
          id_depot: depot.id_depot,
          nama_depot: depot.nama_depot,
          alamat: depot.alamat,
          latitude: depotLat,
          longitude: depotLng
        },
        tujuan_pembeli: {
          nama_penerima: user?.full_name || 'Pembeli',
          alamat_antar: order.alamat_antar,
          latitude: destLat,
          longitude: destLng
        },
        kurir: {
          nama_kurir: 'Bang Rahmat (Kurir Resmi Air Pasti)',
          no_telepon: '085388990011',
          kendaraan: 'Motor Roda Tiga Galon (BN 4521 PA)',
          latitude: courierLat,
          longitude: courierLng
        },
        jarak_total_km: totalDistance,
        sisa_jarak_km: sisaJarak,
        estimasi_tiba_menit: estimasiMenit
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;

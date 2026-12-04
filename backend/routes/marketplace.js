const express = require('express');
const router = express.Router();
const { query, memoryStore, isConnected } = require('../config/db');
const { verifyToken } = require('./auth');

// 1. GET SELURUH PAKET LAYANAN
router.get('/packages', async (req, res) => {
  try {
    let packages = [];
    if (isConnected) {
      packages = await query('SELECT * FROM paket_layanan ORDER BY harga ASC');
    } else {
      packages = memoryStore.paket_layanan;
    }
    res.json({ success: true, count: packages.length, data: packages });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 2. GET SELURUH DEPOT TERSERTIFIKASI
router.get('/depots', async (req, res) => {
  try {
    let depots = [];
    if (isConnected) {
      depots = await query(`
        SELECT d.*, 
               u.full_name as pemilik_nama, 
               u.phone_number,
               COALESCE((SELECT ph FROM uji_kualitas WHERE id_depot = d.id_depot ORDER BY tanggal_uji DESC LIMIT 1), 7.2) as ph_terbaru,
               COALESCE((SELECT tds FROM uji_kualitas WHERE id_depot = d.id_depot ORDER BY tanggal_uji DESC LIMIT 1), 48) as tds_terbaru,
               (SELECT tanggal_uji FROM uji_kualitas WHERE id_depot = d.id_depot ORDER BY tanggal_uji DESC LIMIT 1) as tanggal_uji_terbaru,
               (SELECT laboratorium FROM uji_kualitas WHERE id_depot = d.id_depot ORDER BY tanggal_uji DESC LIMIT 1) as laboratorium_terbaru,
               EXISTS(SELECT 1 FROM uji_kualitas WHERE id_depot = d.id_depot) as has_quality_test
        FROM depot_penjual d
        JOIN users u ON d.id_user = u.id_user
        WHERE d.status_verifikasi = 'verified'
        ORDER BY d.rating DESC
      `);
    } else {
      depots = memoryStore.depot_penjual.filter(d => d.status_verifikasi === 'verified');
    }
    res.json({ success: true, count: depots.length, data: depots });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 3. GET DETAIL DEPOT & RIWAYAT UJI LAB
router.get('/depot/:id', async (req, res) => {
  try {
    const depotId = parseInt(req.params.id);
    let depot = null;
    let ujiLab = [];

    if (isConnected) {
      const rows = await query(`
        SELECT d.*, u.full_name as pemilik_nama, u.phone_number, u.email
        FROM depot_penjual d
        JOIN users u ON d.id_user = u.id_user
        WHERE d.id_depot = ?
      `, [depotId]);
      if (rows && rows.length > 0) depot = rows[0];

      ujiLab = await query('SELECT * FROM uji_kualitas WHERE id_depot = ? ORDER BY tanggal_uji DESC', [depotId]);
    } else {
      depot = memoryStore.depot_penjual.find(d => d.id_depot === depotId);
      ujiLab = memoryStore.uji_kualitas.filter(u => u.id_depot === depotId);
    }

    if (!depot) {
      return res.status(404).json({ success: false, message: 'Depot tidak ditemukan.' });
    }

    res.json({
      success: true,
      data: {
        ...depot,
        riwayat_uji_lab: ujiLab
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 4. PENJUAL MENGUNGGAH / MEMPERBARUI HASIL UJI LAB (pH & TDS)
router.post('/depot/:id/quality-test', verifyToken, async (req, res) => {
  try {
    const depotId = parseInt(req.params.id);
    const { ph, tds, tanggal_uji, laboratorium } = req.body;

    if (!Number.isInteger(depotId) || depotId < 1) {
      return res.status(400).json({ success: false, message: 'ID depot tidak valid.' });
    }
    if (ph === undefined || ph === '' || tds === undefined || tds === '' || !laboratorium) {
      return res.status(400).json({ success: false, message: 'pH, TDS, dan nama Laboratorium wajib diisi.' });
    }

    const phNum = parseFloat(ph);
    const tdsNum = parseInt(tds);
    if (!Number.isFinite(phNum) || phNum < 0 || phNum > 14
      || !Number.isInteger(tdsNum) || tdsNum < 0) {
      return res.status(400).json({ success: false, message: 'Nilai pH atau TDS tidak valid.' });
    }
    if (!req.user || !['penjual', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Hanya penjual depot atau admin yang dapat mencatat hasil uji.' });
    }
    const ownedDepots = await query(
      req.user.role === 'admin'
        ? 'SELECT id_depot FROM depot_penjual WHERE id_depot = ?'
        : 'SELECT id_depot FROM depot_penjual WHERE id_depot = ? AND id_user = ?',
      req.user.role === 'admin' ? [depotId] : [depotId, req.user.id_user]
    );
    if (!ownedDepots[0]) {
      return res.status(403).json({ success: false, message: 'Anda tidak memiliki akses untuk mengubah hasil uji depot ini.' });
    }
    // Standar Permenkes Air Bersih: pH 6.5 - 8.5, TDS < 300 ppm untuk air minum
    const hasil = (phNum >= 6.5 && phNum <= 8.5 && tdsNum <= 300) ? 'layak' : 'perlu_olah';

    if (isConnected) {
      await query(
        'INSERT INTO uji_kualitas (id_depot, tanggal_uji, ph, tds, hasil, laboratorium) VALUES (?, ?, ?, ?, ?, ?)',
        [depotId, tanggal_uji || new Date().toISOString().split('T')[0], phNum, tdsNum, hasil, laboratorium]
      );
    } else {
      memoryStore.uji_kualitas.push({
        id_uji: memoryStore.uji_kualitas.length + 1,
        id_depot: depotId,
        tanggal_uji: tanggal_uji || new Date().toISOString().split('T')[0],
        ph: phNum,
        tds: tdsNum,
        hasil,
        laboratorium
      });
      const d = memoryStore.depot_penjual.find(dep => dep.id_depot === depotId);
      if (d) {
        d.ph_terbaru = phNum;
        d.tds_terbaru = tdsNum;
      }
    }

    res.status(201).json({
      success: true,
      message: 'Data hasil uji kualitas air berhasil dicatat.',
      hasil
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 5. PERMOHONAN SURVEI SUMUR BOR & INSTALASI FILTER
router.post('/survei-bor', async (req, res) => {
  try {
    const { nama_pemohon, no_hp, jenis_layanan, alamat_lengkap, catatan } = req.body;
    if (!nama_pemohon || !no_hp || !alamat_lengkap) {
      return res.status(400).json({ success: false, message: 'Nama, No HP, dan Alamat wajib diisi.' });
    }

    const newSurvei = {
      id_survei: memoryStore.survei_bor.length + 1,
      nama_pemohon,
      no_hp,
      jenis_layanan: jenis_layanan || 'bor_rumah',
      alamat_lengkap,
      catatan: catatan || '-',
      status: 'menunggu_jadwal',
      created_at: new Date()
    };
    memoryStore.survei_bor.push(newSurvei);

    res.status(201).json({
      success: true,
      message: 'Permohonan survei berhasil diajukan! Tim teknisi geolistrik AIR PASTI akan segera menghubungi Anda.',
      data: newSurvei
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 6. GET DAFTAR PERMOHONAN SURVEI BOR
router.get('/survei-bor', async (req, res) => {
  try {
    res.json({
      success: true,
      count: memoryStore.survei_bor.length,
      data: memoryStore.survei_bor
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 7. PENJUAL MENAMBAHKAN LAYANAN GALON ISI ULANG
router.post('/depot/:id/add-service', verifyToken, async (req, res) => {
  try {
    const depotId = parseInt(req.params.id);
    const { nama_layanan, harga, satuan, keterangan } = req.body;
    if (!nama_layanan || !harga || !satuan) {
      return res.status(400).json({ success: false, message: 'nama_layanan, harga, dan satuan wajib diisi.' });
    }

    // Verify depot ownership or admin
    let depot = null;
    if (isConnected) {
      const rows = await query('SELECT * FROM depot_penjual WHERE id_depot = ?', [depotId]);
      depot = rows[0];
    } else {
      depot = memoryStore.depot_penjual.find(d => d.id_depot === depotId);
    }
    if (!depot) {
      return res.status(404).json({ success: false, message: 'Depot tidak ditemukan.' });
    }
    // req.user assumed from verifyToken middleware
    if (req.user.role !== 'admin' && depot.id_user !== req.user.id_user) {
      return res.status(403).json({ success: false, message: 'Tidak memiliki izin untuk menambah layanan pada depot ini.' });
    }

    const newService = {
      id_paket: isConnected ? undefined : memoryStore.paket_layanan.length + 1,
      nama_paket: nama_layanan,
      jenis: 'galon',
      harga: parseInt(harga),
      satuan,
      keterangan: keterangan || ''
    };

    if (isConnected) {
      const result = await query(
        'INSERT INTO paket_layanan (nama_paket, jenis, harga, satuan, keterangan) VALUES (?, ?, ?, ?, ?)',
        [newService.nama_paket, newService.jenis, newService.harga, newService.satuan, newService.keterangan]
      );
      newService.id_paket = result.insertId;
    } else {
      memoryStore.paket_layanan.push({ ...newService, id_paket: newService.id_paket });
    }

    res.status(201).json({ success: true, message: 'Layanan galon berhasil ditambahkan.', data: newService });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 8. PENJUAL MENAMBAHKAN PRODUK LANGSUNG DARI SELLER CENTER
router.post('/add-product', verifyToken, async (req, res) => {
  try {
    const { nama_layanan, harga, satuan, keterangan, jenis } = req.body;
    if (!nama_layanan || !harga) {
      return res.status(400).json({ success: false, message: 'Nama produk dan harga wajib diisi.' });
    }

    if (req.user.role !== 'penjual' && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Hanya penjual atau admin yang dapat menambahkan produk.' });
    }

    const newService = {
      id_paket: isConnected ? undefined : memoryStore.paket_layanan.length + 1,
      nama_paket: nama_layanan,
      jenis: jenis || 'galon',
      harga: parseInt(harga),
      satuan: satuan || 'galon',
      keterangan: keterangan || 'Produk air bersih isi ulang berkualitas tinggi'
    };

    if (isConnected) {
      const result = await query(
        'INSERT INTO paket_layanan (nama_paket, jenis, harga, satuan, keterangan) VALUES (?, ?, ?, ?, ?)',
        [newService.nama_paket, newService.jenis, newService.harga, newService.satuan, newService.keterangan]
      );
      newService.id_paket = result.insertId;
    } else {
      memoryStore.paket_layanan.push({ ...newService, id_paket: newService.id_paket });
    }

    res.status(201).json({ success: true, message: 'Produk berhasil ditambahkan ke etalase toko!', data: newService });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;


const express = require('express');
const router = express.Router();
const { query } = require('../config/db');

// Formula Haversine untuk kalkulasi jarak presisi antara 2 titik koordinat (dalam Kilometer)
function calculateHaversineDistance(lat1, lon1, lat2, lon2) {
  const toRad = (angle) => (angle * Math.PI) / 180;
  const R = 6371; // Radius bumi dalam KM

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distanceKm = R * c;
  return parseFloat(distanceKm.toFixed(2));
}

// 1. GET SELURUH TITIK PRIORITAS KRISIS AIR BANGKA
router.get('/titik-prioritas', async (req, res) => {
  try {
    const { kecamatan, tingkat_krisis } = req.query;
    const filters = [];
    const params = [];
    if (kecamatan) {
      filters.push('kecamatan = ?');
      params.push(kecamatan);
    }
    if (['ringan', 'sedang', 'berat'].includes(tingkat_krisis)) {
      filters.push('tingkat_krisis = ?');
      params.push(tingkat_krisis);
    }
    const where = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
    const titikList = await query(`SELECT * FROM titik_prioritas ${where} ORDER BY id_titik ASC`, params);
    res.json({ success: true, count: titikList.length, data: titikList });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 2. GET DAFTAR SUMBER AIR BAKU
router.get('/sumber-air', async (req, res) => {
  try {
    const sumberList = await query('SELECT * FROM sumber_air ORDER BY id_sumber');
    res.json({ success: true, data: sumberList });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 3. CARI DEPOT MITRA TERDEKAT BERDASARKAN KOORDINAT GPS PEMBELI
router.get('/depot-terdekat', async (req, res) => {
  try {
    const { lat, lng, radius_max_km } = req.query;

    const userLat = parseFloat(lat || '-1.8667');
    const userLng = parseFloat(lng || '106.1167');
    const maxRadius = parseFloat(radius_max_km || '25');

    const depots = await query(`
        SELECT d.*, u.full_name as pemilik_nama, u.phone_number
        FROM depot_penjual d
        JOIN users u ON d.id_user = u.id_user
        WHERE d.status_verifikasi = 'verified'
      `);

    const depotsWithDistance = depots.map(depot => {
      const distance = calculateHaversineDistance(userLat, userLng, parseFloat(depot.latitude), parseFloat(depot.longitude));

      let ongkir = 5000;
      if (distance > 2) {
        ongkir += Math.ceil(distance - 2) * 2000;
      }
      const estimasiMenit = Math.round(15 + distance * 3);
      const isWithinService = distance <= (depot.radius_maksimal_km || 10.0);

      return {
        ...depot,
        jarak_km: distance,
        ongkir_estimasi: ongkir,
        estimasi_pengantaran_menit: estimasiMenit,
        dapat_dijangkau: isWithinService
      };
    });

    depotsWithDistance.sort((a, b) => a.jarak_km - b.jarak_km);
    const filtered = depotsWithDistance.filter(d => d.jarak_km <= maxRadius);

    res.json({
      success: true,
      user_coordinate: { lat: userLat, lng: userLng },
      count: filtered.length,
      data: filtered
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 4. PELAPORAN MANDIRI KRISIS AIR OLEH WARGA (CROWDSOURCED CITIZEN REPORTING)
router.post('/lapor-krisis', async (req, res) => {
  try {
    const { nama_pelapor, no_telepon, lokasi_nama, kecamatan, latitude, longitude, kondisi_air, deskripsi } = req.body;

    if (!nama_pelapor || !lokasi_nama || !latitude || !longitude) {
      return res.status(400).json({ success: false, message: 'Nama, Lokasi, dan Koordinat GPS wajib diisi.' });
    }

    const allowedConditions = ['kering_total', 'surut_parah', 'kotor_berbau'];
    if (!allowedConditions.includes(kondisi_air || 'kering_total')
      || !Number.isFinite(Number(latitude)) || !Number.isFinite(Number(longitude))) {
      return res.status(400).json({ success: false, message: 'Kondisi atau koordinat laporan tidak valid.' });
    }
    const insert = await query(
      `INSERT INTO laporan_krisis_warga
        (nama_pelapor, no_telepon, lokasi_nama, kecamatan, latitude, longitude, kondisi_air, deskripsi)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [nama_pelapor, no_telepon || null, lokasi_nama, kecamatan || 'Bangka',
        Number(latitude), Number(longitude), kondisi_air || 'kering_total', deskripsi || null]
    );
    const report = { id_laporan: insert.insertId, nama_pelapor, lokasi_nama, status_verifikasi: 'menunggu' };

    res.status(201).json({
      success: true,
      message: 'Laporan krisis air Anda berhasil dikirim dan dipetakan di sistem AIR PASTI.',
      data: report
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 5. GET SEMUA LAPORAN KRISIS WARGA
router.get('/laporan-warga', async (req, res) => {
  try {
    const reports = await query('SELECT * FROM laporan_krisis_warga ORDER BY created_at DESC LIMIT 500');
    res.json({
      success: true,
      count: reports.length,
      data: reports
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Tambahkan titik referensi Pulau Bangka (koordinat: -2.3074502, 105.3191033)
module.exports = {
  router,
  calculateHaversineDistance
};

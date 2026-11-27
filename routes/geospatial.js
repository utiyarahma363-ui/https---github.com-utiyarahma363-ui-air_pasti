const express = require('express');
const router = express.Router();
const { query, memoryStore, isConnected } = require('../config/db');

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
    let titikList = [];
    if (isConnected) {
      titikList = await query('SELECT * FROM titik_prioritas ORDER BY tingkat_krisis DESC, id_titik ASC');
    } else {
      titikList = memoryStore.titik_prioritas;
    }
    res.json({ success: true, count: titikList.length, data: titikList });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 2. GET DAFTAR SUMBER AIR BAKU
router.get('/sumber-air', async (req, res) => {
  try {
    let sumberList = [];
    if (isConnected) {
      sumberList = await query('SELECT * FROM sumber_air');
    } else {
      sumberList = [
        {
          id_sumber: 1,
          nama_sumber: 'Sumur Bor TNI Penutuk',
          latitude: -2.5500000,
          longitude: 106.1500000,
          jenis: 'sumur_bor',
          kedalaman_meter: 30,
          kualitas_air: 'layak',
          debit_liter_per_detik: 3.5
        },
        {
          id_sumber: 2,
          nama_sumber: 'Kolong Bekas Tambang Kemuja',
          latitude: -2.0215000,
          longitude: 106.0090000,
          jenis: 'kolong',
          kedalaman_meter: 15,
          kualitas_air: 'perlu_olah',
          debit_liter_per_detik: 12.0
        },
        {
          id_sumber: 3,
          nama_sumber: 'DAM PDAM Pemali (Surut)',
          latitude: -1.8845000,
          longitude: 106.0950000,
          jenis: 'PDAM',
          kedalaman_meter: 5,
          kualitas_air: 'layak',
          debit_liter_per_detik: 1.2
        }
      ];
    }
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

    let depots = [];
    if (isConnected) {
      depots = await query(`
        SELECT d.*, u.full_name as pemilik_nama, u.phone_number
        FROM depot_penjual d
        JOIN users u ON d.id_user = u.id_user
        WHERE d.status_verifikasi = 'verified'
      `);
    } else {
      depots = memoryStore.depot_penjual.filter(d => d.status_verifikasi === 'verified');
    }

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

    const report = {
      id_laporan: memoryStore.laporan_krisis_warga.length + 1,
      nama_pelapor,
      no_telepon: no_telepon || '-',
      lokasi_nama,
      kecamatan: kecamatan || 'Bangka',
      latitude: parseFloat(latitude),
      longitude: parseFloat(longitude),
      kondisi_air: kondisi_air || 'kering_total',
      deskripsi: deskripsi || 'Laporan krisis kekeringan warga.',
      status_verifikasi: 'terverifikasi',
      created_at: new Date()
    };

    memoryStore.laporan_krisis_warga.push(report);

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
    res.json({
      success: true,
      count: memoryStore.laporan_krisis_warga.length,
      data: memoryStore.laporan_krisis_warga
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Tambahkan titik referensi Pulau Bangka (koordinat: -2.3074502, 105.3191033)
if (!isConnected && (!memoryStore.titik_prioritas || memoryStore.titik_prioritas.length === 0)) {
  memoryStore.titik_prioritas = [
    {
      id_titik: 1,
      nama_titik: 'Referensi Pulau Bangka',
      latitude: -2.3074502,
      longitude: 105.3191033,
      tingkat_krisis: 0,
      deskripsi: 'Titik acuan pusat pulau Bangka untuk peta.'
    }
  ];
}

module.exports = {
  router,
  calculateHaversineDistance
};

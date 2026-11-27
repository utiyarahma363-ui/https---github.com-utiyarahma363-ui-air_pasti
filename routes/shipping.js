const express = require('express');
const router = express.Router();
const { calculateHaversineDistance } = require('./geospatial');
const { memoryStore, query, isConnected } = require('../config/db');

// HITUNG BIAYA ONGKIR & ESTIMASI KURIR OTOMATIS (PLUS TUKAR GALON / BELI BARU)
router.post('/calculate', async (req, res) => {
  try {
    const { id_depot, user_lat, user_lng, id_paket, jumlah_galon, tipe_galon } = req.body;

    if (!id_depot || !user_lat || !user_lng) {
      return res.status(400).json({ success: false, message: 'ID Depot dan koordinat pengantaran wajib diisi.' });
    }

    let depot = null;
    let paket = null;

    if (isConnected) {
      const depotRows = await query('SELECT * FROM depot_penjual WHERE id_depot = ?', [id_depot]);
      if (depotRows && depotRows.length > 0) depot = depotRows[0];

      if (id_paket) {
        const paketRows = await query('SELECT * FROM paket_layanan WHERE id_paket = ?', [id_paket]);
        if (paketRows && paketRows.length > 0) paket = paketRows[0];
      }
    } else {
      depot = memoryStore.depot_penjual.find(d => d.id_depot === parseInt(id_depot));
      if (id_paket) {
        paket = memoryStore.paket_layanan.find(p => p.id_paket === parseInt(id_paket));
      }
    }

    if (!depot) {
      return res.status(404).json({ success: false, message: 'Depot tidak ditemukan.' });
    }

    // Hitung jarak Haversine (KM)
    const distanceKm = calculateHaversineDistance(
      parseFloat(depot.latitude),
      parseFloat(depot.longitude),
      parseFloat(user_lat),
      parseFloat(user_lng)
    );

    const maxRadius = depot.radius_maksimal_km || 10.0;
    const diLuarJangkauan = distanceKm > maxRadius;

    // Rumus Ongkir Kurir Depot Bangka:
    // Flat Rp 5.000 untuk 0 - 2 KM awal
    // Di atas 2 KM, ditambah Rp 2.000 per kilometer berikutnya
    let ongkirDasar = 5000;
    if (distanceKm > 2) {
      ongkirDasar += Math.ceil(distanceKm - 2) * 2000;
    }

    // Biaya beban tambahan volume galon: jika > 3 galon, + Rp 1.000 per galon ekstra
    const qty = parseInt(jumlah_galon) || 1;
    let biayaBebanGalon = 0;
    if (qty > 3) {
      biayaBebanGalon = (qty - 3) * 1000;
    }

    const totalOngkir = ongkirDasar + biayaBebanGalon;

    // Hitung Subtotal Produk
    const hargaSatuan = paket ? parseFloat(paket.harga) : 8000;
    const subtotal = hargaSatuan * qty;

    // Tambahan Biaya Galon Baru jika bukan tukar galon kosong (+Rp 45.000 / galon)
    const isBeliGalonBaru = tipe_galon === 'beli_galon_baru';
    const biayaGalonBaru = isBeliGalonBaru ? 45000 * qty : 0;

    const totalBiaya = subtotal + totalOngkir + biayaGalonBaru;
    const estimasiMenit = Math.round(15 + distanceKm * 3);

    res.json({
      success: true,
      depot: {
        id_depot: depot.id_depot,
        nama_depot: depot.nama_depot,
        kecamatan: depot.kecamatan,
        radius_maksimal_km: maxRadius
      },
      jarak_km: distanceKm,
      di_luar_jangkauan: diLuarJangkauan,
      peringatan_jangkauan: diLuarJangkauan ? `Jarak (${distanceKm} km) melebihi batas layanan depot (${maxRadius} km).` : null,
      rincian_biaya: {
        harga_satuan: hargaSatuan,
        jumlah_galon: qty,
        subtotal: subtotal,
        tipe_galon: isBeliGalonBaru ? 'beli_galon_baru' : 'tukar_galon',
        biaya_galon_baru: biayaGalonBaru,
        ongkir_dasar: ongkirDasar,
        biaya_beban_volume: biayaBebanGalon,
        total_ongkir: totalOngkir,
        total_bayar: totalBiaya
      },
      estimasi_pengantaran_menit: estimasiMenit
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;

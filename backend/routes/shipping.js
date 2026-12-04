const express = require('express');
const router = express.Router();
const { calculateHaversineDistance } = require('./geospatial');
const { query } = require('../config/db');

// HITUNG BIAYA ONGKIR & ESTIMASI KURIR OTOMATIS (PLUS TUKAR GALON / BELI BARU)
router.post('/calculate', async (req, res) => {
  try {
    const { id_depot, user_lat, user_lng, id_paket, jumlah_galon, tipe_galon } = req.body;
    const depotId = Number(id_depot);
    const packageId = Number(id_paket);
    const latitude = Number(user_lat);
    const longitude = Number(user_lng);
    const quantity = jumlah_galon === undefined ? 1 : Number(jumlah_galon);
    if (!Number.isInteger(depotId) || depotId <= 0 || !Number.isInteger(packageId) || packageId <= 0
      || !Number.isFinite(latitude) || latitude < -90 || latitude > 90
      || !Number.isFinite(longitude) || longitude < -180 || longitude > 180
      || !Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
      return res.status(400).json({ success: false, message: 'Depot, produk, jumlah, dan koordinat pengantaran wajib valid.' });
    }

    const [depotRows, packageRows, shippingRows] = await Promise.all([
      query('SELECT * FROM depot_penjual WHERE id_depot = ? AND status_verifikasi = \'verified\'', [depotId]),
      query('SELECT * FROM paket_layanan WHERE id_paket = ?', [packageId]),
      query('SELECT * FROM shipping_services WHERE is_active = 1 ORDER BY id_shipping LIMIT 1')
    ]);
    const depot = depotRows[0];
    const paket = packageRows[0];
    const shipping = shippingRows[0];
    if (!depot || !paket) return res.status(404).json({ success: false, message: 'Depot terverifikasi atau produk tidak ditemukan.' });
    if (!shipping) return res.status(503).json({ success: false, message: 'Tarif kurir depot belum dikonfigurasi.' });

    const distanceKm = calculateHaversineDistance(
      Number(depot.latitude),
      Number(depot.longitude),
      latitude,
      longitude
    );

    const maxRadius = depot.radius_maksimal_km || 10.0;
    const diLuarJangkauan = distanceKm > maxRadius;
    const totalOngkir = Number(shipping.base_fee) + (distanceKm > Number(shipping.included_km)
      ? Math.ceil(distanceKm - Number(shipping.included_km)) * Number(shipping.extra_fee_per_km) : 0);
    const qty = quantity;
    const hargaSatuan = Number(paket.harga);
    const subtotal = hargaSatuan * qty;
    const isBeliGalonBaru = tipe_galon === 'beli_galon_baru';
    if (isBeliGalonBaru && (!Number.isFinite(Number(paket.harga_galon_baru)) || Number(paket.harga_galon_baru) <= 0)) {
      return res.status(503).json({ success: false, message: 'Biaya galon baru belum dikonfigurasi untuk produk ini.' });
    }
    const biayaGalonBaru = isBeliGalonBaru ? Number(paket.harga_galon_baru) * qty : 0;

    const totalBiaya = subtotal + totalOngkir + biayaGalonBaru;

    res.json({
      success: true,
      depot: {
        id_depot: depot.id_depot,
        nama_depot: depot.nama_depot,
        kecamatan: depot.kecamatan,
        radius_maksimal_km: maxRadius
      },
      jarak_km: distanceKm,
      layanan_pengiriman: shipping.name,
      jenis_tarif: 'Kurir depot internal; bukan tarif kurir eksternal.',
      di_luar_jangkauan: diLuarJangkauan,
      peringatan_jangkauan: diLuarJangkauan ? `Jarak (${distanceKm} km) melebihi batas layanan depot (${maxRadius} km).` : null,
      rincian_biaya: {
        harga_satuan: hargaSatuan,
        jumlah_galon: qty,
        subtotal: subtotal,
        tipe_galon: isBeliGalonBaru ? 'beli_galon_baru' : 'tukar_galon',
        biaya_galon_baru: biayaGalonBaru,
        ongkir_dasar: totalOngkir,
        biaya_beban_volume: 0,
        total_ongkir: totalOngkir,
        total_bayar: totalBiaya
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;

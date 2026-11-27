const express = require('express');
const router = express.Router();
const { query, memoryStore, isConnected } = require('../config/db');
const { verifyToken } = require('./auth');

// Middleware: Khusus Role Admin
function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Akses ditolak. Rute ini hanya untuk Administrator.' });
  }
  next();
}

// 1. DASHBOARD ANALYTICS DARI DATABASE (SALES, ORDERS, BUYERS, TOP SELLER, PEMBELIAN TERBANYAK)
router.get('/analytics', verifyToken, requireAdmin, async (req, res) => {
  try {
    let totalSales = 0;
    let totalOrders = 0;
    let totalBuyers = 0;
    let topVolumePackages = [];
    let topSellers = [];
    let crisisSummary = { berat: 0, sedang: 0, ringan: 0 };

    if (isConnected) {
      // 1. Total Sales (dari transaksi lunas)
      const salesRes = await query("SELECT COALESCE(SUM(total_bayar), 0) as total_sales, COUNT(id_transaksi) as total_orders FROM transaksi WHERE status_bayar = 'lunas'");
      if (salesRes && salesRes.length > 0) {
        totalSales = parseFloat(salesRes[0].total_sales || 0);
        totalOrders = parseInt(salesRes[0].total_orders || 0);
      }

      // Total seluruh order masuk
      const allOrdersRes = await query('SELECT COUNT(id_transaksi) as all_orders FROM transaksi');
      if (allOrdersRes && allOrdersRes.length > 0) {
        totalOrders = parseInt(allOrdersRes[0].all_orders || 0);
      }

      // 2. Total Pembeli
      const buyersRes = await query("SELECT COUNT(id_user) as total_buyers FROM users WHERE role = 'pembeli'");
      if (buyersRes && buyersRes.length > 0) {
        totalBuyers = parseInt(buyersRes[0].total_buyers || 0);
      }

      // 3. Pembelian Terbanyak (Top Volume Packages)
      topVolumePackages = await query(`
        SELECT p.nama_paket, COUNT(t.id_transaksi) as total_order, SUM(t.jumlah_galon) as total_galon, SUM(t.total_bayar) as total_omzet
        FROM transaksi t
        JOIN paket_layanan p ON t.id_paket = p.id_paket
        GROUP BY p.id_paket, p.nama_paket
        ORDER BY total_order DESC
        LIMIT 5
      `);

      // 4. Top Seller (Depot Terlaris)
      topSellers = await query(`
        SELECT d.nama_depot, d.kecamatan, d.rating, COUNT(t.id_transaksi) as total_transaksi, COALESCE(SUM(t.total_bayar), 0) as omzet
        FROM depot_penjual d
        LEFT JOIN transaksi t ON d.id_depot = t.id_depot AND t.status_bayar = 'lunas'
        WHERE d.status_verifikasi = 'verified'
        GROUP BY d.id_depot, d.nama_depot, d.kecamatan, d.rating
        ORDER BY omzet DESC, total_transaksi DESC
        LIMIT 5
      `);

      // 5. Sebaran Krisis Geospasial
      const crisisRows = await query('SELECT tingkat_krisis, COUNT(*) as count FROM titik_prioritas GROUP BY tingkat_krisis');
      crisisRows.forEach(r => {
        if (crisisSummary[r.tingkat_krisis] !== undefined) {
          crisisSummary[r.tingkat_krisis] = parseInt(r.count);
        }
      });
    } else {
      // In-Memory Agregasi
      const paidOrders = memoryStore.transaksi.filter(t => t.status_bayar === 'lunas');
      totalSales = paidOrders.reduce((sum, t) => sum + parseFloat(t.total_bayar), 0);
      totalOrders = memoryStore.transaksi.length;
      totalBuyers = memoryStore.users.filter(u => u.role === 'pembeli').length;

      // Top Volume
      const packageMap = {};
      memoryStore.transaksi.forEach(t => {
        const pkg = memoryStore.paket_layanan.find(p => p.id_paket === t.id_paket) || { nama_paket: 'Galon' };
        if (!packageMap[pkg.nama_paket]) {
          packageMap[pkg.nama_paket] = { nama_paket: pkg.nama_paket, total_order: 0, total_galon: 0, total_omzet: 0 };
        }
        packageMap[pkg.nama_paket].total_order += 1;
        packageMap[pkg.nama_paket].total_galon += (t.jumlah_galon || 1);
        packageMap[pkg.nama_paket].total_omzet += parseFloat(t.total_bayar || 0);
      });
      topVolumePackages = Object.values(packageMap);

      // Top Sellers
      topSellers = memoryStore.depot_penjual.map(d => {
        const dOrders = memoryStore.transaksi.filter(t => t.id_depot === d.id_depot);
        const omzet = dOrders.filter(t => t.status_bayar === 'lunas').reduce((s, t) => s + parseFloat(t.total_bayar), 0);
        return {
          nama_depot: d.nama_depot,
          kecamatan: d.kecamatan,
          rating: d.rating,
          total_transaksi: dOrders.length,
          omzet: omzet
        };
      }).sort((a, b) => b.omzet - a.omzet);

      // Krisis Geospasial
      memoryStore.titik_prioritas.forEach(tp => {
        if (crisisSummary[tp.tingkat_krisis] !== undefined) {
          crisisSummary[tp.tingkat_krisis]++;
        }
      });
    }

    res.json({
      success: true,
      analytics: {
        total_sales: totalSales,
        total_orders: totalOrders,
        total_buyers: totalBuyers,
        top_volume_packages: topVolumePackages,
        top_sellers: topSellers,
        crisis_summary: crisisSummary
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 2. GET DAFTAR DEPOT YANG MENUNGGU VERIFIKASI (PENDING)
router.get('/pending-depots', verifyToken, requireAdmin, async (req, res) => {
  try {
    let list = [];
    if (isConnected) {
      list = await query(`
        SELECT d.*, u.full_name, u.phone_number, u.email
        FROM depot_penjual d
        JOIN users u ON d.id_user = u.id_user
        WHERE d.status_verifikasi = 'pending'
      `);
    } else {
      list = memoryStore.depot_penjual
        .filter(d => d.status_verifikasi === 'pending')
        .map(d => {
          const u = memoryStore.users.find(usr => usr.id_user === d.id_user) || {};
          return { ...d, full_name: u.full_name, phone_number: u.phone_number, email: u.email };
        });
    }
    res.json({ success: true, count: list.length, data: list });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 3. VERIFIKASI DEPOT (VERIFIED / REJECTED)
router.patch('/verify-depot/:id', verifyToken, requireAdmin, async (req, res) => {
  try {
    const depotId = parseInt(req.params.id);
    const { status } = req.body; // 'verified' atau 'rejected'

    if (!['verified', 'rejected'].includes(status)) {
      return res.status(400).json({ success: false, message: "Status harus 'verified' atau 'rejected'." });
    }

    if (isConnected) {
      await query('UPDATE depot_penjual SET status_verifikasi = ? WHERE id_depot = ?', [status, depotId]);
    } else {
      const d = memoryStore.depot_penjual.find(dep => dep.id_depot === depotId);
      if (d) d.status_verifikasi = status;
    }

    res.json({ success: true, message: `Status depot berhasil diperbarui menjadi ${status}.` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 4. VERIFIKASI BUKTI PEMBAYARAN TRANSFER (LUNAS / DITOLAK)
router.patch('/verify-payment/:id', verifyToken, requireAdmin, async (req, res) => {
  try {
    const orderId = parseInt(req.params.id);
    const { status_bayar } = req.body; // 'lunas' atau 'ditolak'

    if (!['lunas', 'ditolak'].includes(status_bayar)) {
      return res.status(400).json({ success: false, message: "Status harus 'lunas' atau 'ditolak'." });
    }

    if (isConnected) {
      const pengirimanUpdate = status_bayar === 'lunas' ? 'diproses' : 'menunggu';
      await query('UPDATE transaksi SET status_bayar = ?, status_pengiriman = ? WHERE id_transaksi = ?', [status_bayar, pengirimanUpdate, orderId]);
    } else {
      const t = memoryStore.transaksi.find(trx => trx.id_transaksi === orderId);
      if (t) {
        t.status_bayar = status_bayar;
        if (status_bayar === 'lunas') t.status_pengiriman = 'diproses';
      }
    }

    res.json({ success: true, message: `Status pembayaran transaksi diperbarui menjadi ${status_bayar}.` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 5. GET SEMUA TRANSAKSI UNTUK AUDIT ADMIN
router.get('/all-orders', verifyToken, requireAdmin, async (req, res) => {
  try {
    let orders = [];
    if (isConnected) {
      orders = await query(`
        SELECT t.*, u.full_name as nama_pembeli, d.nama_depot, p.nama_paket
        FROM transaksi t
        JOIN users u ON t.id_user = u.id_user
        JOIN depot_penjual d ON t.id_depot = d.id_depot
        JOIN paket_layanan p ON t.id_paket = p.id_paket
        ORDER BY t.created_at DESC
      `);
    } else {
      orders = memoryStore.transaksi.map(t => {
        const u = memoryStore.users.find(usr => usr.id_user === t.id_user) || {};
        const d = memoryStore.depot_penjual.find(dp => dp.id_depot === t.id_depot) || {};
        const p = memoryStore.paket_layanan.find(pk => pk.id_paket === t.id_paket) || {};
        return {
          ...t,
          nama_pembeli: u.full_name || 'Pembeli',
          nama_depot: d.nama_depot || 'Depot',
          nama_paket: p.nama_paket || 'Galon'
        };
      }).reverse();
    }
    res.json({ success: true, count: orders.length, data: orders });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;


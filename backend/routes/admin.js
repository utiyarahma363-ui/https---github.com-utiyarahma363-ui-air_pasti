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

  router.get('/overview', verifyToken, requireAdmin, async (req, res) => {
    try {
      const [
        users,
        buyers,
        sellers,
        couriers,
        depots,
        activeProducts,
        pendingDepots,
        pendingCouriers,
        transactions,
        waitingOrders,
        completedOrders,
        payments,
        reports,
        salesDaily,
        topProducts,
        topDepots,
        latestOrders
      ] = await Promise.all([
        query('SELECT COUNT(*) AS total FROM users'),
        query("SELECT COUNT(*) AS total FROM users WHERE role='pembeli'"),
        query("SELECT COUNT(*) AS total FROM users WHERE role='penjual'"),
        query("SELECT COUNT(*) AS total FROM users WHERE role='kurir'"),
        query('SELECT COUNT(*) AS total FROM depot_penjual'),
        query('SELECT COUNT(*) AS total FROM seller_products WHERE is_active=1'),
        query("SELECT COUNT(*) AS total FROM depot_penjual WHERE status_verifikasi='pending'"),
        query("SELECT COUNT(*) AS total FROM courier_profiles WHERE status_verifikasi='pending'"),
        query("SELECT COUNT(*) AS total FROM transaksi WHERE kode_transaksi NOT LIKE 'DEMO-%'"),
        query("SELECT COUNT(*) AS total FROM transaksi WHERE kode_transaksi NOT LIKE 'DEMO-%' AND status_pengiriman IN ('menunggu','diproses')"),
        query("SELECT COUNT(*) AS total FROM transaksi WHERE kode_transaksi NOT LIKE 'DEMO-%' AND status_pengiriman='selesai'"),
        query(`SELECT COUNT(*) AS total,
                      COALESCE(SUM(CASE WHEN status_bayar='lunas' THEN total_bayar ELSE 0 END),0) AS revenue,
                      COALESCE(SUM(CASE WHEN status_bayar='lunas' THEN ongkir ELSE 0 END),0) AS shipping,
                      COALESCE(SUM(CASE WHEN status_bayar='lunas' THEN diskon ELSE 0 END),0) AS discounts
               FROM transaksi WHERE kode_transaksi NOT LIKE 'DEMO-%'`),
        query('SELECT COUNT(*) AS total FROM laporan_krisis_warga'),
        query(`SELECT DATE(created_at) AS date,
                      COUNT(*) AS orders,
                      COALESCE(SUM(CASE WHEN status_bayar='lunas' THEN total_bayar ELSE 0 END),0) AS revenue
               FROM transaksi
               WHERE kode_transaksi NOT LIKE 'DEMO-%'
                 AND created_at >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
               GROUP BY DATE(created_at) ORDER BY date ASC`),
        query(`SELECT p.nama_paket AS name, SUM(t.jumlah_galon) AS quantity
               FROM transaksi t JOIN paket_layanan p ON p.id_paket=t.id_paket
               WHERE t.status_bayar='lunas' AND t.kode_transaksi NOT LIKE 'DEMO-%'
               GROUP BY p.id_paket,p.nama_paket ORDER BY quantity DESC LIMIT 5`),
        query(`SELECT d.nama_depot AS name,d.kecamatan,
                      COALESCE(SUM(CASE WHEN t.status_bayar='lunas' THEN t.total_bayar ELSE 0 END),0) AS revenue
               FROM depot_penjual d LEFT JOIN transaksi t ON t.id_depot=d.id_depot
                 AND t.kode_transaksi NOT LIKE 'DEMO-%'
               GROUP BY d.id_depot,d.nama_depot,d.kecamatan ORDER BY revenue DESC LIMIT 5`),
        query(`SELECT t.id_transaksi,t.kode_transaksi,t.created_at,t.status_bayar,t.status_pengiriman,t.total_bayar,
                      u.full_name AS buyer_name,d.nama_depot,p.nama_paket
               FROM transaksi t JOIN users u ON u.id_user=t.id_user
               JOIN depot_penjual d ON d.id_depot=t.id_depot
               JOIN paket_layanan p ON p.id_paket=t.id_paket
               WHERE t.kode_transaksi NOT LIKE 'DEMO-%'
               ORDER BY t.created_at DESC LIMIT 10`)
      ]);

      res.json({
        success: true,
        summary: {
          users: users[0].total,
          buyers: buyers[0].total,
          sellers: sellers[0].total,
          couriers: couriers[0].total,
          depots: depots[0].total,
          active_products: activeProducts[0].total,
          pending_depots: pendingDepots[0].total,
          pending_couriers: pendingCouriers[0].total,
          transactions: transactions[0].total,
          waiting_orders: waitingOrders[0].total,
          completed_orders: completedOrders[0].total,
          payments: payments[0].total,
          revenue: payments[0].revenue,
          shipping: payments[0].shipping,
          discounts: payments[0].discounts,
          reports: reports[0].total
        },
        charts: { sales_daily: salesDaily },
        top_products: topProducts,
        top_depots: topDepots,
        latest_orders: latestOrders
      });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  router.get('/users', verifyToken, requireAdmin, async (req, res) => {
    try {
      const role = req.query.role;
      const status = req.query.status;
      const search = req.query.search;
      const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
      const page = Math.max(Number(req.query.page) || 1, 1);
      const offset = (page - 1) * limit;
      const filters = [];
      const values = [];
      if (['pembeli', 'penjual', 'kurir', 'admin'].includes(role)) {
        filters.push('u.role=?');
        values.push(role);
      }
      if (['active', 'inactive'].includes(status)) {
        filters.push('u.is_active=?');
        values.push(status === 'active' ? 1 : 0);
      }
      if (search) {
        filters.push('(u.full_name LIKE ? OR u.email LIKE ? OR u.phone_number LIKE ?)');
        values.push(`%${search}%`, `%${search}%`, `%${search}%`);
      }
      const where = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
      const countRows = await query(`SELECT COUNT(*) AS total FROM users u ${where}`, values);
      const rows = await query(
        `SELECT u.id_user,u.full_name,u.email,u.phone_number,u.role,u.is_active,u.created_at,
                d.nama_depot,d.kecamatan AS depot_kecamatan,d.status_verifikasi AS depot_verification_status,
                cp.status_verifikasi AS courier_verification_status,cp.vehicle_type,cp.kabupaten_kota AS courier_region
         FROM users u
         LEFT JOIN depot_penjual d ON d.id_user=u.id_user
         LEFT JOIN courier_profiles cp ON cp.id_user=u.id_user
         ${where} ORDER BY u.created_at DESC LIMIT ? OFFSET ?`,
        [...values, limit, offset]
      );
      res.json({ success: true, count: countRows[0].total, page, limit, data: rows });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  router.get('/depots', verifyToken, requireAdmin, async (req, res) => {
    try {
      const status = ['pending', 'verified', 'rejected'].includes(req.query.status) ? req.query.status : null;
      const params = status ? [status] : [];
      const where = status ? 'WHERE d.status_verifikasi=?' : '';
      const rows = await query(
        `SELECT d.id_depot,d.id_user,d.nama_depot,d.alamat,d.kecamatan,d.provinsi,d.kabupaten_kota,
                d.latitude,d.longitude,d.jenis_depot,d.status_verifikasi,d.created_at,
                u.full_name AS owner_name,u.email,u.phone_number,
                (SELECT COUNT(*) FROM seller_products sp WHERE sp.id_depot=d.id_depot) AS product_count
         FROM depot_penjual d JOIN users u ON u.id_user=d.id_user
         ${where} ORDER BY d.created_at DESC LIMIT 500`,
        params
      );
      return res.json({ success: true, count: rows.length, data: rows });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  });

  router.get('/courier-jobs', verifyToken, requireAdmin, async (req, res) => {
    try {
      const rows = await query(
        `SELECT j.id_job,j.title,j.vehicle_type,j.work_type,j.delivery_area,j.payment_type,
                j.payment_details,j.required_couriers,j.status,j.created_at,d.nama_depot,
                (SELECT COUNT(*) FROM courier_applications a WHERE a.id_job=j.id_job) AS application_count
         FROM courier_jobs j JOIN depot_penjual d ON d.id_depot=j.id_depot
         ORDER BY j.created_at DESC LIMIT 500`
      );
      return res.json({ success: true, count: rows.length, data: rows });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  });

  router.get('/map-data', verifyToken, requireAdmin, async (req, res) => {
    try {
      const [crisis, sources, depots] = await Promise.all([
        query(`SELECT id_titik,nama_lokasi,kecamatan,kabupaten,latitude,longitude,
                      tingkat_krisis,jumlah_rumah_terdampak,keterangan
               FROM titik_prioritas ORDER BY id_titik`),
        query(`SELECT id_sumber,nama_sumber,jenis,latitude,longitude,kualitas_air,kedalaman_meter
               FROM sumber_air ORDER BY id_sumber`),
        query(`SELECT d.id_depot,nama_depot,alamat,kecamatan,latitude,longitude,u.phone_number
               FROM depot_penjual d JOIN users u ON u.id_user=d.id_user
               ORDER BY d.created_at DESC`)
      ]);
      return res.json({ success: true, data: { crisis, sources, depots } });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  });

  router.get('/quality', verifyToken, requireAdmin, async (req, res) => {
    try {
      const rows = await query(
        `SELECT d.id_depot,d.nama_depot,d.kecamatan,d.status_verifikasi,
                (SELECT ph FROM uji_kualitas q WHERE q.id_depot=d.id_depot ORDER BY q.tanggal_uji DESC,q.id_uji DESC LIMIT 1) AS ph_terbaru,
                (SELECT tds FROM uji_kualitas q WHERE q.id_depot=d.id_depot ORDER BY q.tanggal_uji DESC,q.id_uji DESC LIMIT 1) AS tds_terbaru,
                (SELECT tanggal_uji FROM uji_kualitas q WHERE q.id_depot=d.id_depot ORDER BY q.tanggal_uji DESC,q.id_uji DESC LIMIT 1) AS tanggal_uji_terbaru,
                (SELECT laboratorium FROM uji_kualitas q WHERE q.id_depot=d.id_depot ORDER BY q.tanggal_uji DESC,q.id_uji DESC LIMIT 1) AS laboratorium_terbaru,
                EXISTS(SELECT 1 FROM uji_kualitas q WHERE q.id_depot=d.id_depot) AS has_quality_test
         FROM depot_penjual d WHERE d.status_verifikasi='verified' ORDER BY d.nama_depot`
      );
      return res.json({ success: true, data: rows });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  });

  router.get('/crisis-reports', verifyToken, requireAdmin, async (req, res) => {
    try {
      const rows = await query(
        `SELECT id_laporan,nama_pelapor,no_telepon,lokasi_nama,kecamatan,latitude,longitude,
                kondisi_air,deskripsi,status_verifikasi,created_at
         FROM laporan_krisis_warga ORDER BY created_at DESC LIMIT 500`
      );
      return res.json({ success: true, count: rows.length, data: rows });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  });

  router.patch('/crisis-reports/:id/status', verifyToken, requireAdmin, async (req, res) => {
    try {
      const { status } = req.body;
      if (!['menunggu', 'terverifikasi', 'ditolak'].includes(status)) {
        return res.status(400).json({ success: false, message: 'Status laporan tidak valid.' });
      }
      const result = await query(
        'UPDATE laporan_krisis_warga SET status_verifikasi=? WHERE id_laporan=?',
        [status, req.params.id]
      );
      if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Laporan krisis tidak ditemukan.' });
      return res.json({ success: true, message: 'Status laporan krisis diperbarui.' });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  });

  router.get('/notifications', verifyToken, requireAdmin, async (req, res) => {
    try {
      const [depots, couriers, payments, reports] = await Promise.all([
        query("SELECT COUNT(*) AS total FROM depot_penjual WHERE status_verifikasi='pending'"),
        query("SELECT COUNT(*) AS total FROM courier_profiles WHERE status_verifikasi='pending'"),
        query("SELECT COUNT(*) AS total FROM transaksi WHERE kode_transaksi NOT LIKE 'DEMO-%' AND status_bayar='menunggu_verifikasi'"),
        query("SELECT COUNT(*) AS total FROM laporan_krisis_warga WHERE status_verifikasi='menunggu'")
      ]);
      return res.json({
        success: true,
        data: {
          pending_depots: depots[0].total,
          pending_couriers: couriers[0].total,
          pending_payments: payments[0].total,
          pending_reports: reports[0].total
        }
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  });

  router.get('/settings', verifyToken, requireAdmin, async (req, res) => {
    try {
      const [database] = await query('SELECT DATABASE() AS name,CURRENT_TIMESTAMP AS checked_at');
      return res.json({
        success: true,
        data: {
          api: 'online',
          database: 'connected',
          database_name: database.name,
          checked_at: database.checked_at,
          node_environment: process.env.NODE_ENV || 'development'
        }
      });
    } catch (error) {
      return res.status(503).json({ success: false, message: 'Koneksi database MySQL tidak tersedia.' });
    }
  });

  router.get('/activity', verifyToken, requireAdmin, async (req, res) => {
    try {
      const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 200);
      const rows = await query(
        `SELECT id_activity,admin_name,method,resource,status_code,created_at
         FROM admin_activity_logs ORDER BY created_at DESC LIMIT ?`,
        [limit]
      );
      return res.json({ success: true, count: rows.length, data: rows });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  });

  router.patch('/users/:id/status', verifyToken, requireAdmin, async (req, res) => {
    try {
      const isActive = req.body.is_active === true || req.body.is_active === 1;
      const target = await query('SELECT id_user,role,is_active FROM users WHERE id_user=?', [req.params.id]);
      if (!target[0]) return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
      if (target[0].role === 'admin' && req.user.id_user === target[0].id_user) {
        return res.status(400).json({ success: false, message: 'Admin tidak dapat menonaktifkan akunnya sendiri.' });
      }
      await query('UPDATE users SET is_active=? WHERE id_user=?', [isActive ? 1 : 0, req.params.id]);
      res.json({ success: true, message: isActive ? 'Akun diaktifkan.' : 'Akun dinonaktifkan.' });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

// 1. DASHBOARD ANALYTICS DARI DATABASE (SALES, ORDERS, BUYERS, TOP SELLER, PEMBELIAN TERBANYAK)
router.get('/analytics', verifyToken, requireAdmin, async (req, res) => {
  try {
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
    const dateConditions = [];
    const dateValues = [];
    if (from) {
      dateConditions.push('created_at >= ?');
      dateValues.push(from);
    }
    if (to) {
      dateConditions.push('created_at < DATE_ADD(?, INTERVAL 1 DAY)');
      dateValues.push(to);
    }
    const dateSql = dateConditions.length ? ` AND ${dateConditions.join(' AND ')}` : '';
    const buyerDateSql = dateConditions.length ? dateSql : ' AND created_at >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)';
    let totalSales = 0;
    let totalOrders = 0;
    let totalBuyers = 0;
    let newBuyers = 0;
    let orderStatusCounts = [];
    let topVolumePackages = [];
    let topSellers = [];
    let crisisSummary = { berat: 0, sedang: 0, ringan: 0 };

    if (isConnected) {
      const [salesRes, allOrdersRes, buyersRes, newBuyersRes, orderStatuses, packages, sellers, crisisRows] = await Promise.all([
        query(`SELECT COALESCE(SUM(total_bayar), 0) AS total_sales
               FROM transaksi WHERE status_bayar = 'lunas' AND kode_transaksi NOT LIKE 'DEMO-%'${dateSql}`, dateValues),
        query(`SELECT COUNT(id_transaksi) AS all_orders FROM transaksi WHERE kode_transaksi NOT LIKE 'DEMO-%'${dateSql}`, dateValues),
        query("SELECT COUNT(id_user) AS total_buyers FROM users WHERE role = 'pembeli' AND is_active = 1"),
        query(`SELECT COUNT(id_user) AS total FROM users WHERE role = 'pembeli' AND is_active = 1${buyerDateSql}`, dateValues),
        query(`SELECT status_bayar, status_pengiriman, COUNT(*) AS total
               FROM transaksi WHERE kode_transaksi NOT LIKE 'DEMO-%'${dateSql}
               GROUP BY status_bayar, status_pengiriman`, dateValues),
        query(`SELECT p.nama_paket, COUNT(t.id_transaksi) AS total_order,
                      COALESCE(SUM(t.jumlah_galon), 0) AS total_galon,
                      COALESCE(SUM(t.total_bayar), 0) AS total_omzet
               FROM transaksi t JOIN paket_layanan p ON t.id_paket = p.id_paket
               WHERE t.status_bayar = 'lunas' AND t.kode_transaksi NOT LIKE 'DEMO-%'${dateSql.replaceAll('created_at', 't.created_at')}
               GROUP BY p.id_paket, p.nama_paket
               ORDER BY total_galon DESC, total_order DESC LIMIT 5`, dateValues),
        query(`SELECT d.nama_depot, d.kecamatan, d.rating,
                      COUNT(t.id_transaksi) AS total_transaksi,
                      COALESCE(SUM(t.jumlah_galon), 0) AS total_produk,
                      COALESCE(SUM(t.total_bayar), 0) AS omzet
               FROM depot_penjual d
               LEFT JOIN transaksi t ON d.id_depot = t.id_depot AND t.status_bayar = 'lunas'
                 AND t.kode_transaksi NOT LIKE 'DEMO-%'${dateSql.replaceAll('created_at', 't.created_at')}
               WHERE d.status_verifikasi = 'verified'
               GROUP BY d.id_depot, d.nama_depot, d.kecamatan, d.rating
               ORDER BY omzet DESC, total_transaksi DESC LIMIT 5`, dateValues),
        query('SELECT tingkat_krisis, COUNT(*) AS count FROM titik_prioritas GROUP BY tingkat_krisis')
      ]);
      totalSales = Number(salesRes[0]?.total_sales || 0);
      totalOrders = Number(allOrdersRes[0]?.all_orders || 0);
      totalBuyers = Number(buyersRes[0]?.total_buyers || 0);
      newBuyers = Number(newBuyersRes[0]?.total || 0);
      orderStatusCounts = orderStatuses;
      topVolumePackages = packages;
      topSellers = sellers;
      crisisRows.forEach(r => {
        if (crisisSummary[r.tingkat_krisis] !== undefined) {
          crisisSummary[r.tingkat_krisis] = Number(r.count);
        }
      });
    } else {
      const inPeriod = (date) => {
        const orderDate = new Date(date).toISOString().slice(0, 10);
        return (!from || orderDate >= from) && (!to || orderDate <= to);
      };
      const periodOrders = memoryStore.transaksi.filter(t => inPeriod(t.created_at) && !String(t.kode_transaksi || '').startsWith('DEMO-'));
      const paidOrders = periodOrders.filter(t => t.status_bayar === 'lunas');
      totalSales = paidOrders.reduce((sum, t) => sum + parseFloat(t.total_bayar), 0);
      totalOrders = periodOrders.length;
      totalBuyers = memoryStore.users.filter(u => u.role === 'pembeli' && Number(u.is_active) === 1).length;
      const defaultBuyerStart = new Date();
      defaultBuyerStart.setDate(defaultBuyerStart.getDate() - 30);
      newBuyers = memoryStore.users.filter((user) => {
        if (user.role !== 'pembeli' || Number(user.is_active) !== 1) return false;
        const created = new Date(user.created_at).toISOString().slice(0, 10);
        return dateConditions.length ? (!from || created >= from) && (!to || created <= to)
          : new Date(user.created_at) >= defaultBuyerStart;
      }).length;
      const statusMap = new Map();
      periodOrders.forEach((order) => {
        const key = `${order.status_bayar}|${order.status_pengiriman}`;
        statusMap.set(key, (statusMap.get(key) || 0) + 1);
      });
      orderStatusCounts = [...statusMap.entries()].map(([key, total]) => {
        const [status_bayar, status_pengiriman] = key.split('|');
        return { status_bayar, status_pengiriman, total };
      });

      const packageMap = {};
      paidOrders.forEach(t => {
        const pkg = memoryStore.paket_layanan.find(p => p.id_paket === t.id_paket) || { nama_paket: 'Galon' };
        if (!packageMap[pkg.nama_paket]) {
          packageMap[pkg.nama_paket] = { nama_paket: pkg.nama_paket, total_order: 0, total_galon: 0, total_omzet: 0 };
        }
        packageMap[pkg.nama_paket].total_order += 1;
        packageMap[pkg.nama_paket].total_galon += (t.jumlah_galon || 1);
        packageMap[pkg.nama_paket].total_omzet += parseFloat(t.total_bayar || 0);
      });
      topVolumePackages = Object.values(packageMap).sort((a, b) => b.total_galon - a.total_galon).slice(0, 5);

      topSellers = memoryStore.depot_penjual.filter((depot) => depot.status_verifikasi === 'verified').map(d => {
        const dOrders = paidOrders.filter(t => t.id_depot === d.id_depot);
        const omzet = dOrders.reduce((s, t) => s + parseFloat(t.total_bayar), 0);
        return {
          nama_depot: d.nama_depot,
          kecamatan: d.kecamatan,
          rating: d.rating,
          total_transaksi: dOrders.length,
          total_produk: dOrders.reduce((sum, order) => sum + Number(order.jumlah_galon || 0), 0),
          omzet: omzet
        };
      }).sort((a, b) => b.omzet - a.omzet).slice(0, 5);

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
        new_buyers: newBuyers,
        order_status_counts: orderStatusCounts,
        top_volume_packages: topVolumePackages,
        top_sellers: topSellers,
        crisis_summary: crisisSummary,
        period: { from: from || null, to: to || null }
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
    const depotId = Number(req.params.id);
    const { status } = req.body; // 'verified' atau 'rejected'

    if (!Number.isSafeInteger(depotId) || depotId <= 0) {
      return res.status(400).json({ success: false, message: 'ID depot tidak valid.' });
    }
    if (!['verified', 'rejected'].includes(status)) {
      return res.status(400).json({ success: false, message: "Status harus 'verified' atau 'rejected'." });
    }

    if (isConnected) {
      const depots = await query('SELECT id_depot FROM depot_penjual WHERE id_depot=?', [depotId]);
      if (!depots[0]) return res.status(404).json({ success: false, message: 'Depot tidak ditemukan.' });
      await query('UPDATE depot_penjual SET status_verifikasi = ? WHERE id_depot = ?', [status, depotId]);
    } else {
      const d = memoryStore.depot_penjual.find(dep => dep.id_depot === depotId);
      if (!d) return res.status(404).json({ success: false, message: 'Depot tidak ditemukan.' });
      d.status_verifikasi = status;
    }

    return res.json({ success: true, message: `Status depot berhasil diperbarui menjadi ${status}.` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 4. VERIFIKASI BUKTI PEMBAYARAN TRANSFER (LUNAS / DITOLAK)
router.patch('/verify-payment/:id', verifyToken, requireAdmin, async (req, res) => {
  try {
    const orderId = Number(req.params.id);
    const { status_bayar } = req.body; // 'lunas' atau 'ditolak'

    if (!Number.isSafeInteger(orderId) || orderId <= 0) {
      return res.status(400).json({ success: false, message: 'ID transaksi tidak valid.' });
    }
    if (!['lunas', 'ditolak'].includes(status_bayar)) {
      return res.status(400).json({ success: false, message: "Status harus 'lunas' atau 'ditolak'." });
    }

    if (isConnected) {
      const orders = await query('SELECT id_transaksi FROM transaksi WHERE id_transaksi=?', [orderId]);
      if (!orders[0]) return res.status(404).json({ success: false, message: 'Transaksi tidak ditemukan.' });
      const pengirimanUpdate = status_bayar === 'lunas' ? 'diproses' : 'menunggu';
      await query('UPDATE transaksi SET status_bayar = ?, status_pengiriman = ? WHERE id_transaksi = ?', [status_bayar, pengirimanUpdate, orderId]);
    } else {
      const t = memoryStore.transaksi.find(trx => trx.id_transaksi === orderId);
      if (!t) return res.status(404).json({ success: false, message: 'Transaksi tidak ditemukan.' });
      t.status_bayar = status_bayar;
      if (status_bayar === 'lunas') t.status_pengiriman = 'diproses';
    }

    return res.json({ success: true, message: `Status pembayaran transaksi diperbarui menjadi ${status_bayar}.` });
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


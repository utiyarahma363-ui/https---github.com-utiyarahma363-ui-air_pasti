const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { query, transaction } = require('../config/db');
const { verifyToken } = require('./auth');

const router = express.Router();
const productUploadDir = path.join(__dirname, '..', 'uploads', 'products');
fs.mkdirSync(productUploadDir, { recursive: true });
const productUpload = multer({
  storage: multer.diskStorage({
    destination: productUploadDir,
    filename(req, file, callback) {
      callback(null, `${crypto.randomBytes(20).toString('hex')}${path.extname(file.originalname).toLowerCase()}`);
    }
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter(req, file, callback) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      return callback(new Error('Foto produk harus JPG, PNG, atau WebP.'));
    }
    return callback(null, true);
  }
});
const ROLES = {
  buyer: (req, res, next) => requireRole(['pembeli'])(req, res, next),
  seller: (req, res, next) => requireRole(['penjual'])(req, res, next),
  admin: (req, res, next) => requireRole(['admin'])(req, res, next)
};

function requireRole(roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Akses tidak diizinkan untuk peran ini.' });
    }
    return next();
  };
}

function validCoordinate(value, min, max) {
  const number = Number(value);
  return Number.isFinite(number) && number >= min && number <= max;
}

function distanceKm(lat1, lng1, lat2, lng2) {
  const radians = (value) => value * Math.PI / 180;
  const dLat = radians(lat2 - lat1);
  const dLng = radians(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function createOrderCode() {
  return `AP-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

router.get('/products', async (req, res) => {
  try {
    const { q, category, min_price, max_price, payment, delivery, seller_type, rating } = req.query;
    const filters = ["sp.is_active = 1", "d.status_verifikasi = 'verified'"];
    const values = [];
    if (q) {
      filters.push('(p.nama_paket LIKE ? OR p.keterangan LIKE ? OR d.nama_depot LIKE ?)');
      values.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    if (category) {
      filters.push('sp.category = ?');
      values.push(category);
    }
    if (min_price !== undefined && Number.isFinite(Number(min_price))) {
      filters.push('COALESCE(sp.promo_price, p.harga) >= ?');
      values.push(Number(min_price));
    }
    if (max_price !== undefined && Number.isFinite(Number(max_price))) {
      filters.push('COALESCE(sp.promo_price, p.harga) <= ?');
      values.push(Number(max_price));
    }
    if (rating !== undefined && Number.isFinite(Number(rating))) {
      filters.push('(SELECT COALESCE(AVG(r.rating), 0) FROM product_reviews r WHERE r.id_depot = d.id_depot) >= ?');
      values.push(Number(rating));
    }
    if (payment && !['transfer_bank', 'qris', 'e_wallet', 'cod'].includes(payment)) {
      return res.status(400).json({ success: false, message: 'Filter metode pembayaran tidak dikenal.' });
    }
    if (payment) {
      filters.push('FIND_IN_SET(?, sp.payment_methods) > 0');
      values.push(payment);
    }
    if (delivery && !['kurir_depot', 'ambil_di_depot'].includes(delivery)) {
      return res.status(400).json({ success: false, message: 'Filter pengiriman tidak dikenal.' });
    }
    if (delivery) {
      filters.push('(sp.delivery_mode = ? OR sp.delivery_mode = ?)');
      values.push(delivery, 'keduanya');
    }
    if (seller_type && !['depot_isi_ulang', 'amdk', 'pengeboran', 'filter'].includes(seller_type)) {
      return res.status(400).json({ success: false, message: 'Filter tipe penjual tidak dikenal.' });
    }
    if (seller_type) {
      filters.push('d.jenis_depot = ?');
      values.push(seller_type);
    }
    const rows = await query(`
      SELECT sp.id_product, sp.id_depot, sp.id_paket, sp.category, sp.image_url,
             sp.weight_gram, sp.stock, sp.promo_price, p.nama_paket AS name,
             p.harga AS price, p.satuan AS unit, p.keterangan AS description,
             p.jenis AS type, d.id_user AS seller_id, d.jenis_depot AS seller_type,
             sp.payment_methods, sp.delivery_mode,
             d.nama_depot AS seller_name, d.kecamatan,
             d.latitude, d.longitude, d.radius_maksimal_km,
             COALESCE((SELECT AVG(r.rating) FROM product_reviews r WHERE r.id_depot = d.id_depot), 0) AS rating,
             COALESCE((SELECT SUM(t.jumlah_galon) FROM transaksi t
                       WHERE t.id_depot = d.id_depot AND t.id_paket = p.id_paket
                         AND t.status_bayar = 'lunas'
                         AND t.kode_transaksi NOT LIKE 'DEMO-%'), 0) AS sold_quantity
      FROM seller_products sp
      JOIN paket_layanan p ON p.id_paket = sp.id_paket
      JOIN depot_penjual d ON d.id_depot = sp.id_depot
      WHERE ${filters.join(' AND ')}
      ORDER BY sp.created_at DESC
      LIMIT 100
    `, values);
    return res.json({ success: true, count: rows.length, data: rows });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.get('/reports', verifyToken, async (req, res) => {
  try {
    if (!['penjual', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Laporan hanya tersedia untuk akun mitra dan admin.' });
    }

    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    const to = req.query.to || new Date().toISOString().slice(0, 10);
    const from = req.query.from || `${to.slice(0, 7)}-01`;
    const start = Date.parse(`${from}T00:00:00Z`);
    const end = Date.parse(`${to}T00:00:00Z`);
    if (!datePattern.test(from) || !datePattern.test(to) || !Number.isFinite(start) || !Number.isFinite(end)
      || new Date(start).toISOString().slice(0, 10) !== from
      || new Date(end).toISOString().slice(0, 10) !== to
      || end < start || end - start > 366 * 24 * 60 * 60 * 1000) {
      return res.status(400).json({ success: false, message: 'Rentang tanggal laporan tidak valid (maksimal 366 hari).' });
    }

    const conditions = ["t.kode_transaksi NOT LIKE 'DEMO-%'", 't.created_at >= ?', 't.created_at < DATE_ADD(?, INTERVAL 1 DAY)'];
    const params = [from, to];
    if (req.user.role === 'penjual') {
      const depots = await query('SELECT id_depot FROM depot_penjual WHERE id_user = ? LIMIT 1', [req.user.id_user]);
      if (!depots[0]) return res.status(404).json({ success: false, message: 'Profil depot belum tersedia.' });
      conditions.push('t.id_depot = ?');
      params.push(depots[0].id_depot);
    }
    const where = conditions.join(' AND ');
    const [summary, daily, recentOrders] = await Promise.all([
      query(`SELECT COUNT(*) AS orders,
                    SUM(CASE WHEN t.status_bayar = 'lunas' THEN 1 ELSE 0 END) AS paid_orders,
                    COALESCE(SUM(CASE WHEN t.status_bayar = 'lunas' THEN t.total_bayar ELSE 0 END), 0) AS sales,
                    COALESCE(SUM(CASE WHEN t.status_bayar = 'lunas' THEN t.jumlah_galon ELSE 0 END), 0) AS units_sold,
                    SUM(CASE WHEN t.sales_channel = 'online' THEN 1 ELSE 0 END) AS online_orders,
                    SUM(CASE WHEN t.sales_channel = 'pos' THEN 1 ELSE 0 END) AS pos_orders
             FROM transaksi t WHERE ${where}`, params),
      query(`SELECT DATE(t.created_at) AS day, COUNT(*) AS orders,
                    SUM(CASE WHEN t.status_bayar = 'lunas' THEN 1 ELSE 0 END) AS paid_orders,
                    COALESCE(SUM(CASE WHEN t.status_bayar = 'lunas' THEN t.total_bayar ELSE 0 END), 0) AS sales
             FROM transaksi t WHERE ${where}
             GROUP BY DATE(t.created_at) ORDER BY day`, params),
      query(`SELECT t.id_transaksi, t.kode_transaksi, t.total_bayar, t.status_bayar,
                    t.sales_channel, t.created_at
             FROM transaksi t WHERE ${where}
             ORDER BY t.created_at DESC LIMIT 20`, params)
    ]);

    return res.json({
      success: true,
      report: { from, to, summary: summary[0], daily, recent_orders: recentOrders }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.get('/dashboard', verifyToken, async (req, res) => {
  try {
    if (req.user.role === 'pembeli') {
      const [summary, orders, wishlist] = await Promise.all([
        query(`SELECT COUNT(*) AS order_count,
                      COALESCE(SUM(CASE WHEN status_bayar = 'lunas' THEN total_bayar ELSE 0 END), 0) AS spend
               FROM transaksi WHERE id_user = ? AND sales_channel = 'online'`, [req.user.id_user]),
        query(`SELECT t.id_transaksi, t.kode_transaksi, t.total_bayar, t.status_bayar,
                      t.status_pengiriman, t.created_at, p.nama_paket, d.nama_depot
               FROM transaksi t
               JOIN paket_layanan p ON p.id_paket = t.id_paket
               JOIN depot_penjual d ON d.id_depot = t.id_depot
               WHERE t.id_user = ? AND t.sales_channel = 'online'
               ORDER BY t.created_at DESC LIMIT 10`, [req.user.id_user]),
        query(`SELECT sp.id_product, p.nama_paket AS name, p.harga AS price, sp.promo_price
               FROM wishlists w JOIN seller_products sp ON sp.id_product = w.id_product
               JOIN paket_layanan p ON p.id_paket = sp.id_paket
               WHERE w.id_user = ?`, [req.user.id_user])
      ]);
      return res.json({ success: true, role: req.user.role, summary: summary[0], orders, wishlist });
    }

    if (req.user.role === 'penjual') {
      const [depotRows] = [await query('SELECT * FROM depot_penjual WHERE id_user = ? LIMIT 1', [req.user.id_user])];
      if (!depotRows[0]) return res.status(404).json({ success: false, message: 'Profil depot belum tersedia.' });
      const depot = depotRows[0];
      const [summary, products, orders] = await Promise.all([
        query(`SELECT COUNT(*) AS order_count,
                      COALESCE(SUM(CASE WHEN status_bayar = 'lunas' THEN total_bayar ELSE 0 END), 0) AS sales
               FROM transaksi WHERE id_depot = ? AND kode_transaksi NOT LIKE 'DEMO-%'`, [depot.id_depot]),
        query(`SELECT sp.id_product, sp.id_paket, sp.category, sp.image_url, sp.stock,
                      sp.promo_price, p.nama_paket AS name, p.harga AS price, p.satuan AS unit
               FROM seller_products sp JOIN paket_layanan p ON p.id_paket = sp.id_paket
               WHERE sp.id_depot = ? ORDER BY sp.created_at DESC`, [depot.id_depot]),
        query(`SELECT t.*, u.full_name AS buyer_name, p.nama_paket AS product_name
               FROM transaksi t JOIN users u ON u.id_user = t.id_user
               JOIN paket_layanan p ON p.id_paket = t.id_paket
               WHERE t.id_depot = ? AND t.sales_channel = 'online'
                 AND t.kode_transaksi NOT LIKE 'DEMO-%'
               ORDER BY t.created_at DESC LIMIT 20`, [depot.id_depot])
      ]);
      return res.json({ success: true, role: req.user.role, depot, summary: summary[0], products, orders });
    }

    if (req.user.role === 'kurir') {
      const profiles = await query('SELECT * FROM courier_profiles WHERE id_user=? LIMIT 1', [req.user.id_user]);
      const profile = profiles[0] || null;
      if (!profile) return res.json({ success: true, role: req.user.role, courier_profile: null, summary: {}, assignments: [], applications: [] });
      const [partners, assignments, applications, earnings] = await Promise.all([
        query('SELECT COUNT(*) AS total FROM depot_couriers WHERE id_courier_profile=? AND status=\'active\'', [profile.id_courier_profile]),
        query(`SELECT ca.*, t.kode_transaksi,d.nama_depot
               FROM courier_assignments ca JOIN transaksi t ON t.id_transaksi=ca.id_transaksi
               JOIN depot_penjual d ON d.id_depot=ca.id_depot
               WHERE ca.id_courier_profile=? ORDER BY ca.created_at DESC LIMIT 20`, [profile.id_courier_profile]),
        query(`SELECT ca.*, j.title,d.nama_depot
               FROM courier_applications ca JOIN courier_jobs j ON j.id_job=ca.id_job
               JOIN depot_penjual d ON d.id_depot=j.id_depot
               WHERE ca.id_courier_profile=? ORDER BY ca.created_at DESC LIMIT 20`, [profile.id_courier_profile]),
        query(`SELECT COALESCE(SUM(amount),0) AS total,
                      SUM(CASE WHEN status='pending' THEN amount ELSE 0 END) AS pending,
                      SUM(CASE WHEN status='paid' THEN amount ELSE 0 END) AS paid
               FROM courier_earnings WHERE id_courier_profile=?`, [profile.id_courier_profile])
      ]);
      return res.json({
        success: true,
        role: req.user.role,
        courier_profile: profile,
        summary: {
          depot_count: partners[0].total,
          new_orders: assignments.filter((item) => item.status === 'offered').length,
          active_deliveries: assignments.filter((item) => ['accepted', 'picked_up', 'on_delivery'].includes(item.status)).length,
          completed_deliveries: assignments.filter((item) => item.status === 'delivered').length,
          earnings_total: earnings[0].total,
          earnings_pending: earnings[0].pending,
          earnings_paid: earnings[0].paid
        },
        assignments,
        applications
      });
    }

    if (req.user.role === 'admin') {
      const [sales, buyers, topProducts, topSellers, recentOrders, crisis, pendingDepots, pendingReturns, reports] = await Promise.all([
        query(`SELECT COALESCE(SUM(total_bayar), 0) AS sales,
                      COUNT(*) AS paid_orders FROM transaksi WHERE status_bayar = 'lunas'
                        AND kode_transaksi NOT LIKE 'DEMO-%'`),
        query(`SELECT COUNT(*) AS buyers FROM users WHERE role = 'pembeli' AND is_active = 1`),
        query(`SELECT p.nama_paket AS name, SUM(t.jumlah_galon) AS quantity,
                      COUNT(*) AS orders FROM transaksi t
               JOIN paket_layanan p ON p.id_paket = t.id_paket
               WHERE t.status_bayar = 'lunas' AND t.kode_transaksi NOT LIKE 'DEMO-%'
               GROUP BY p.id_paket, p.nama_paket
               ORDER BY quantity DESC LIMIT 5`),
        query(`SELECT d.nama_depot AS name, d.kecamatan,
                      COUNT(t.id_transaksi) AS orders,
                      COALESCE(SUM(CASE WHEN t.status_bayar = 'lunas' THEN t.total_bayar ELSE 0 END), 0) AS sales
               FROM depot_penjual d LEFT JOIN transaksi t ON t.id_depot = d.id_depot
                 AND t.status_bayar = 'lunas'
                 AND t.kode_transaksi NOT LIKE 'DEMO-%'
               GROUP BY d.id_depot ORDER BY sales DESC LIMIT 5`),
        query(`SELECT t.id_transaksi, t.kode_transaksi, t.total_bayar, t.status_bayar,
                      t.status_pengiriman, t.created_at, u.full_name AS buyer_name,
                      d.nama_depot, p.nama_paket
               FROM transaksi t JOIN users u ON u.id_user = t.id_user
               JOIN depot_penjual d ON d.id_depot = t.id_depot
               JOIN paket_layanan p ON p.id_paket = t.id_paket
               WHERE t.kode_transaksi NOT LIKE 'DEMO-%'
               ORDER BY t.created_at DESC LIMIT 200`),
        query(`SELECT tingkat_krisis, COUNT(*) AS total FROM titik_prioritas GROUP BY tingkat_krisis`),
        query(`SELECT d.id_depot, d.nama_depot, d.kecamatan, u.full_name, u.email
               FROM depot_penjual d JOIN users u ON u.id_user = d.id_user
               WHERE d.status_verifikasi = 'pending' ORDER BY d.created_at ASC`),
        query(`SELECT r.*, t.kode_transaksi, u.full_name AS buyer_name
               FROM order_returns r JOIN transaksi t ON t.id_transaksi = r.id_transaksi
               JOIN users u ON u.id_user = r.id_user WHERE r.status IN ('diajukan', 'ditinjau')
               ORDER BY r.created_at ASC`),
        query('SELECT * FROM laporan_krisis_warga ORDER BY created_at DESC LIMIT 50')
      ]);
      const allOrders = await query("SELECT COUNT(*) AS total FROM transaksi WHERE kode_transaksi NOT LIKE 'DEMO-%'");
      return res.json({
        success: true,
        role: req.user.role,
        summary: { ...sales[0], buyers: buyers[0].buyers, orders: allOrders[0].total },
        top_products: topProducts,
        top_sellers: topSellers,
        recent_orders: recentOrders,
        crisis,
        pending_depots: pendingDepots,
        pending_returns: pendingReturns,
        crisis_reports: reports
      });
    }
    return res.status(403).json({ success: false, message: 'Peran pengguna tidak didukung.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.get('/admin/products', verifyToken, ROLES.admin, async (req, res) => {
  try {
    const rows = await query(`SELECT sp.*, p.nama_paket AS name, p.harga AS price,
      d.nama_depot, d.status_verifikasi FROM seller_products sp
      JOIN paket_layanan p ON p.id_paket = sp.id_paket
      JOIN depot_penjual d ON d.id_depot = sp.id_depot
      ORDER BY sp.created_at DESC LIMIT 500`);
    return res.json({ success: true, data: rows });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.patch('/admin/products/:id', verifyToken, ROLES.admin, async (req, res) => {
  try {
    const { stock, is_active, price } = req.body;
    if (stock !== undefined && (!Number.isInteger(Number(stock)) || Number(stock) < 0)) {
      return res.status(400).json({ success: false, message: 'Stok harus berupa bilangan bulat non-negatif.' });
    }
    const rows = await query('SELECT id_paket FROM seller_products WHERE id_product = ?', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ success: false, message: 'Produk tidak ditemukan.' });
    if (stock !== undefined || is_active !== undefined) {
      const clauses = [];
      const values = [];
      if (stock !== undefined) { clauses.push('stock = ?'); values.push(Number(stock)); }
      if (is_active !== undefined) { clauses.push('is_active = ?'); values.push(is_active ? 1 : 0); }
      await query(`UPDATE seller_products SET ${clauses.join(', ')} WHERE id_product = ?`, [...values, req.params.id]);
    }
    if (price !== undefined) {
      const amount = Number(price);
      if (!Number.isFinite(amount) || amount <= 0) return res.status(400).json({ success: false, message: 'Harga harus lebih besar dari nol.' });
      await query('UPDATE paket_layanan SET harga = ? WHERE id_paket = ?', [amount, rows[0].id_paket]);
    }
    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.get('/seller/products', verifyToken, ROLES.seller, async (req, res) => {
  try {
    const rows = await query(`SELECT sp.*, p.nama_paket AS name, p.harga AS price,
                                     p.jenis AS type, p.satuan AS unit, p.keterangan AS description
                              FROM seller_products sp JOIN paket_layanan p ON p.id_paket = sp.id_paket
                              JOIN depot_penjual d ON d.id_depot = sp.id_depot
                              WHERE d.id_user = ? ORDER BY sp.created_at DESC`, [req.user.id_user]);
    return res.json({ success: true, data: rows });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/seller/products', verifyToken, ROLES.seller, productUpload.single('image'), async (req, res) => {
  try {
    const { name, description, price, type, unit, category, stock, image_url, weight_gram, promo_price, payment_methods, delivery_mode } = req.body;
    if (!String(name || '').trim() || !Number.isFinite(Number(price)) || Number(price) <= 0 || !Number.isInteger(Number(stock)) || Number(stock) < 0) {
      return res.status(400).json({ success: false, message: 'Nama, harga positif, dan stok valid wajib diisi.' });
    }
    if (promo_price !== undefined && promo_price !== '' && (!Number.isFinite(Number(promo_price)) || Number(promo_price) <= 0 || Number(promo_price) >= Number(price))) {
      return res.status(400).json({ success: false, message: 'Harga promo harus lebih besar dari nol dan lebih rendah dari harga produk.' });
    }
    if (weight_gram !== undefined && weight_gram !== '' && (!Number.isInteger(Number(weight_gram)) || Number(weight_gram) <= 0)) {
      return res.status(400).json({ success: false, message: 'Berat perkiraan harus berupa bilangan bulat positif.' });
    }
    const depotRows = await query('SELECT id_depot FROM depot_penjual WHERE id_user = ?', [req.user.id_user]);
    const depot = depotRows[0];
    if (!depot) return res.status(404).json({ success: false, message: 'Depot penjual tidak ditemukan.' });
    const methodList = Array.isArray(payment_methods)
      ? payment_methods
      : String(payment_methods || '').split(',');
    const allowedMethods = methodList.filter((method) => ['transfer_bank', 'qris', 'e_wallet', 'cod'].includes(method));
    const result = await transaction(async (connection) => {
      const [pkg] = await connection.query(
        'INSERT INTO paket_layanan (nama_paket, jenis, harga, satuan, keterangan) VALUES (?, ?, ?, ?, ?)',
        [String(name).trim(), ['galon', 'bor', 'filter'].includes(type) ? type : 'galon', Number(price), String(unit || 'per galon').trim(), description || '']
      );
      const [product] = await connection.query(
        `INSERT INTO seller_products
          (id_depot, id_paket, category, image_url, weight_gram, stock, promo_price, payment_methods, delivery_mode)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [depot.id_depot, pkg.insertId, category || 'air-minum', req.file ? `/uploads/products/${req.file.filename}` : image_url || null,
          Number(weight_gram) || 19000, Number(stock), promo_price ? Number(promo_price) : null,
          allowedMethods.length ? allowedMethods.join(',') : 'transfer_bank,qris,e_wallet,cod',
          ['kurir_depot', 'ambil_di_depot', 'keduanya'].includes(delivery_mode) ? delivery_mode : 'keduanya']
      );
      return { id_product: product.insertId, id_paket: pkg.insertId };
    });
    return res.status(201).json({ success: true, data: result });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.patch('/seller/products/:id', verifyToken, ROLES.seller, async (req, res) => {
  try {
    const { stock, price, promo_price, image_url, description, name, category, is_active } = req.body;
    const products = await query(`SELECT sp.id_product, sp.id_paket FROM seller_products sp
                                  JOIN depot_penjual d ON d.id_depot = sp.id_depot
                                  WHERE sp.id_product = ? AND d.id_user = ?`,
    [req.params.id, req.user.id_user]);
    if (!products[0]) return res.status(404).json({ success: false, message: 'Produk tidak ditemukan.' });
    if (stock !== undefined) {
      if (!Number.isInteger(Number(stock)) || Number(stock) < 0) return res.status(400).json({ success: false, message: 'Stok harus berupa bilangan bulat non-negatif.' });
      await query('UPDATE seller_products SET stock = ? WHERE id_product = ?', [Number(stock), req.params.id]);
    }
    const productFields = [];
    const productValues = [];
    if (promo_price !== undefined) { productFields.push('promo_price = ?'); productValues.push(promo_price === null ? null : Number(promo_price)); }
    if (image_url !== undefined) { productFields.push('image_url = ?'); productValues.push(image_url || null); }
    if (category !== undefined) { productFields.push('category = ?'); productValues.push(String(category).slice(0, 80)); }
    if (is_active !== undefined) { productFields.push('is_active = ?'); productValues.push(is_active ? 1 : 0); }
    if (productFields.length) await query(`UPDATE seller_products SET ${productFields.join(', ')} WHERE id_product = ?`, [...productValues, req.params.id]);

    const packageFields = [];
    const packageValues = [];
    if (price !== undefined) { packageFields.push('harga = ?'); packageValues.push(Number(price)); }
    if (description !== undefined) { packageFields.push('keterangan = ?'); packageValues.push(String(description)); }
    if (name !== undefined) { packageFields.push('nama_paket = ?'); packageValues.push(String(name)); }
    if (packageFields.length) await query(`UPDATE paket_layanan SET ${packageFields.join(', ')} WHERE id_paket = ?`, [...packageValues, products[0].id_paket]);
    return res.json({ success: true, message: 'Produk berhasil diperbarui.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.get('/addresses', verifyToken, ROLES.buyer, async (req, res) => {
  try {
    const rows = await query('SELECT * FROM customer_addresses WHERE id_user = ? ORDER BY is_default DESC, id_address DESC', [req.user.id_user]);
    return res.json({ success: true, data: rows });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/addresses', verifyToken, ROLES.buyer, async (req, res) => {
  try {
    const { label, recipient_name, phone_number, address, kecamatan, latitude, longitude, is_default } = req.body;
    if (!recipient_name || !phone_number || !address || !kecamatan
      || !validCoordinate(latitude, -90, 90) || !validCoordinate(longitude, -180, 180)) {
      return res.status(400).json({ success: false, message: 'Data alamat dan koordinat yang valid wajib diisi.' });
    }
    const result = await transaction(async (connection) => {
      if (is_default) await connection.query('UPDATE customer_addresses SET is_default = 0 WHERE id_user = ?', [req.user.id_user]);
      return connection.query(
        `INSERT INTO customer_addresses (id_user, label, recipient_name, phone_number, address, kecamatan, latitude, longitude, is_default)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [req.user.id_user, label || 'Rumah', recipient_name, phone_number, address, kecamatan, Number(latitude), Number(longitude), is_default ? 1 : 0]
      );
    });
    return res.status(201).json({ success: true, id_address: result[0].insertId });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.get('/cart', verifyToken, ROLES.buyer, async (req, res) => {
  try {
    const rows = await query(`
      SELECT c.id_cart, c.quantity, sp.id_product, sp.stock, sp.promo_price,
             p.nama_paket AS name, p.harga AS price, p.satuan AS unit,
             d.nama_depot AS seller_name, d.kecamatan
      FROM shopping_carts c
      JOIN seller_products sp ON sp.id_product = c.id_product
      JOIN paket_layanan p ON p.id_paket = sp.id_paket
      JOIN depot_penjual d ON d.id_depot = sp.id_depot
      WHERE c.id_user = ? AND sp.is_active = 1 AND d.status_verifikasi = 'verified'
      ORDER BY c.updated_at DESC
    `, [req.user.id_user]);
    return res.json({ success: true, count: rows.length, data: rows });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/cart/:productId', verifyToken, ROLES.buyer, async (req, res) => {
  try {
    const quantity = Number(req.body.quantity || 1);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
      return res.status(400).json({ success: false, message: 'Jumlah keranjang harus antara 1 dan 50.' });
    }
    const products = await query(`
      SELECT sp.id_product, sp.stock
      FROM seller_products sp
      JOIN depot_penjual d ON d.id_depot = sp.id_depot
      WHERE sp.id_product = ? AND sp.is_active = 1 AND d.status_verifikasi = 'verified'
    `, [req.params.productId]);
    if (!products[0]) return res.status(404).json({ success: false, message: 'Produk tidak tersedia.' });
    if (Number(products[0].stock) < quantity) {
      return res.status(409).json({ success: false, message: 'Stok produk tidak mencukupi.' });
    }
    await query(`
      INSERT INTO shopping_carts (id_user, id_product, quantity)
      VALUES (?, ?, ?)
      ON DUPLICATE KEY UPDATE quantity = LEAST(quantity + VALUES(quantity), 50)
    `, [req.user.id_user, req.params.productId, quantity]);
    return res.status(201).json({ success: true, message: 'Produk ditambahkan ke keranjang.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.patch('/cart/:productId', verifyToken, ROLES.buyer, async (req, res) => {
  try {
    const quantity = Number(req.body.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
      return res.status(400).json({ success: false, message: 'Jumlah keranjang harus antara 1 dan 50.' });
    }
    const result = await query(
      'UPDATE shopping_carts SET quantity = ? WHERE id_user = ? AND id_product = ?',
      [quantity, req.user.id_user, req.params.productId]
    );
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Produk tidak ada di keranjang.' });
    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.delete('/cart/:productId', verifyToken, ROLES.buyer, async (req, res) => {
  try {
    await query('DELETE FROM shopping_carts WHERE id_user = ? AND id_product = ?', [req.user.id_user, req.params.productId]);
    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.get('/wishlist', verifyToken, ROLES.buyer, async (req, res) => {
  try {
    const rows = await query(`SELECT sp.id_product, p.nama_paket AS name, p.harga AS price,
                                     sp.promo_price, sp.image_url, d.nama_depot AS seller_name
                              FROM wishlists w JOIN seller_products sp ON sp.id_product = w.id_product
                              JOIN paket_layanan p ON p.id_paket = sp.id_paket
                              JOIN depot_penjual d ON d.id_depot = sp.id_depot
                              WHERE w.id_user = ?`, [req.user.id_user]);
    return res.json({ success: true, data: rows });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/wishlist/:productId', verifyToken, ROLES.buyer, async (req, res) => {
  try {
    await query('INSERT IGNORE INTO wishlists (id_user, id_product) VALUES (?, ?)', [req.user.id_user, req.params.productId]);
    return res.status(201).json({ success: true });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.delete('/wishlist/:productId', verifyToken, ROLES.buyer, async (req, res) => {
  try {
    await query('DELETE FROM wishlists WHERE id_user = ? AND id_product = ?', [req.user.id_user, req.params.productId]);
    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/orders', verifyToken, ROLES.buyer, async (req, res) => {
  try {
    const { id_product, quantity, id_address, payment_method, delivery_method, address, latitude, longitude, voucher_code } = req.body;
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > 50) return res.status(400).json({ success: false, message: 'Jumlah produk harus antara 1 dan 50.' });
    if (!['transfer_bank', 'qris', 'e_wallet', 'cod'].includes(payment_method)) return res.status(400).json({ success: false, message: 'Metode pembayaran tidak valid.' });

    const order = await transaction(async (connection) => {
      const delivery = delivery_method || 'kurir_depot';
      let destination;
      if (delivery === 'kurir_depot' && id_address) {
        const [addresses] = await connection.query(
          'SELECT * FROM customer_addresses WHERE id_address = ? AND id_user = ?',
          [id_address, req.user.id_user]
        );
        destination = addresses[0];
      } else if (delivery === 'kurir_depot' && address
        && validCoordinate(latitude, -90, 90) && validCoordinate(longitude, -180, 180)) {
        destination = { address, latitude: Number(latitude), longitude: Number(longitude) };
      }
      if (delivery === 'kurir_depot' && !destination) {
        const error = new Error('Pilih atau masukkan alamat pengiriman yang valid.');
        error.statusCode = 400;
        throw error;
      }
      const [products] = await connection.query(`
        SELECT sp.*, p.harga, p.nama_paket, p.jenis, d.nama_depot, d.latitude AS depot_lat,
               d.longitude AS depot_lng, d.radius_maksimal_km
        FROM seller_products sp
        JOIN paket_layanan p ON p.id_paket = sp.id_paket
        JOIN depot_penjual d ON d.id_depot = sp.id_depot
        WHERE sp.id_product = ? AND sp.is_active = 1 AND d.status_verifikasi = 'verified'
        FOR UPDATE`, [id_product]);
      const product = products[0];
      if (!product) {
        const error = new Error('Produk tidak tersedia atau depot belum diverifikasi.');
        error.statusCode = 404;
        throw error;
      }
      if (product.stock < qty) {
        const error = new Error('Stok produk tidak mencukupi.');
        error.statusCode = 409;
        throw error;
      }
      if (!['kurir_depot', 'ambil_di_depot'].includes(delivery)
        || !String(product.payment_methods).split(',').includes(payment_method)
        || !['keduanya', delivery].includes(product.delivery_mode)) {
        const error = new Error('Metode pembayaran atau pengiriman tidak tersedia untuk produk ini.');
        error.statusCode = 400;
        throw error;
      }
      if (delivery === 'ambil_di_depot') {
        destination = {
          address: `Ambil di depot ${product.nama_depot}`,
          latitude: Number(product.depot_lat),
          longitude: Number(product.depot_lng)
        };
      }
      const distance = delivery === 'ambil_di_depot' ? 0
        : distanceKm(Number(product.depot_lat), Number(product.depot_lng), Number(destination.latitude), Number(destination.longitude));
      if (distance > Number(product.radius_maksimal_km)) {
        const error = new Error('Alamat berada di luar jangkauan pengiriman depot ini.');
        error.statusCode = 400;
        throw error;
      }
      const [shipping] = await connection.query('SELECT * FROM shipping_services WHERE is_active = 1 ORDER BY id_shipping LIMIT 1');
      if (!shipping[0]) throw new Error('Opsi pengiriman belum dikonfigurasi.');
      const ship = shipping[0];
      const shippingFee = delivery === 'ambil_di_depot' ? 0 : Number(ship.base_fee) + (distance > Number(ship.included_km)
        ? Math.ceil(distance - Number(ship.included_km)) * Number(ship.extra_fee_per_km) : 0);
      const unitPrice = product.promo_price == null ? Number(product.harga) : Number(product.promo_price);
      const subtotal = unitPrice * qty;
      let discount = 0;
      let voucher = null;
      if (voucher_code) {
        const [vouchers] = await connection.query(
          `SELECT * FROM vouchers WHERE code = ? AND is_active = 1 AND starts_at <= NOW()
           AND ends_at >= NOW() AND (id_depot IS NULL OR id_depot = ?) FOR UPDATE`,
          [String(voucher_code).trim().toUpperCase(), product.id_depot]
        );
        voucher = vouchers[0];
        if (!voucher || subtotal < Number(voucher.minimum_order)) {
          const error = new Error('Voucher tidak berlaku untuk pesanan ini.');
          error.statusCode = 400;
          throw error;
        }
        discount = voucher.discount_type === 'percent'
          ? Math.floor(subtotal * Number(voucher.discount_value) / 100)
          : Number(voucher.discount_value);
        discount = Math.min(discount, subtotal);
      }
      const total = subtotal + shippingFee - discount;
      const code = createOrderCode();
      const [insert] = await connection.query(`
        INSERT INTO transaksi
          (kode_transaksi, id_user, id_depot, id_paket, jumlah_galon, sales_channel,
           metode_bayar, subtotal, ongkir, diskon, total_bayar, alamat_antar,
           latitude_antar, longitude_antar, status_bayar)
        VALUES (?, ?, ?, ?, ?, 'online', ?, ?, ?, ?, ?, ?, ?, ?, 'menunggu_bukti')`,
      [code, req.user.id_user, product.id_depot, product.id_paket, qty, payment_method,
        subtotal, shippingFee, discount, total,
        destination.address, destination.latitude, destination.longitude]);
      await connection.query('UPDATE seller_products SET stock = stock - ? WHERE id_product = ?', [qty, id_product]);
      if (voucher) {
        await connection.query(
          'INSERT INTO voucher_redemptions (id_voucher, id_transaksi, id_user, discount_amount) VALUES (?, ?, ?, ?)',
          [voucher.id_voucher, insert.insertId, req.user.id_user, discount]
        );
      }
      return { id_transaksi: insert.insertId, kode_transaksi: code, subtotal, ongkir: shippingFee, diskon: discount, total_bayar: total, jarak_km: Number(distance.toFixed(2)), nama_depot: product.nama_depot };
    });
    return res.status(201).json({ success: true, order });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
});

router.post('/pos', verifyToken, ROLES.seller, async (req, res) => {
  try {
    const { id_product, quantity, payment_method, customer_name, customer_phone, customer_address } = req.body;
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > 100) return res.status(400).json({ success: false, message: 'Jumlah harus berupa angka antara 1 dan 100.' });
    if (!['tunai', 'qris', 'transfer_bank', 'e_wallet'].includes(payment_method)) return res.status(400).json({ success: false, message: 'Metode pembayaran POS tidak valid.' });
    const order = await transaction(async (connection) => {
      const [rows] = await connection.query(`
        SELECT sp.*, p.harga, p.nama_paket, d.id_depot
        FROM seller_products sp
        JOIN paket_layanan p ON p.id_paket = sp.id_paket
        JOIN depot_penjual d ON d.id_depot = sp.id_depot
        WHERE sp.id_product = ? AND d.id_user = ? AND sp.is_active = 1
        FOR UPDATE`, [id_product, req.user.id_user]);
      const product = rows[0];
      if (!product) {
        const error = new Error('Produk tidak ditemukan pada depot Anda.');
        error.statusCode = 404;
        throw error;
      }
      if (Number(product.stock) < qty) {
        const error = new Error('Stok tidak mencukupi.');
        error.statusCode = 409;
        throw error;
      }
      const subtotal = Number(product.promo_price || product.harga) * qty;
      const code = createOrderCode();
      let customerId = null;
      if (customer_phone && customer_name) {
        await connection.query(`INSERT INTO pos_customers (created_by, full_name, phone_number, address)
          VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE full_name = VALUES(full_name), address = VALUES(address)`,
        [req.user.id_user, customer_name, customer_phone, customer_address || null]);
        const [customers] = await connection.query('SELECT id_customer FROM pos_customers WHERE created_by = ? AND phone_number = ?', [req.user.id_user, customer_phone]);
        customerId = customers[0].id_customer;
      }
      const [insert] = await connection.query(`
        INSERT INTO transaksi
          (kode_transaksi, id_user, id_depot, id_paket, jumlah_galon, id_pos_customer, sales_channel,
           metode_bayar, subtotal, ongkir, total_bayar, status_bayar, status_pengiriman,
           alamat_antar, latitude_antar, longitude_antar, catatan)
        VALUES (?, ?, ?, ?, ?, ?, 'pos', ?, ?, 0, ?, 'lunas', 'selesai', ?, 0, 0, ?)`,
      [code, req.user.id_user, product.id_depot, product.id_paket, qty, customerId, payment_method, subtotal, subtotal,
        'Transaksi POS - ambil di depot', `Pelanggan: ${customer_name || 'Walk-in'}; Telepon: ${customer_phone || '-'}`]);
      await connection.query('UPDATE seller_products SET stock = stock - ? WHERE id_product = ?', [qty, id_product]);
      return { id_transaksi: insert.insertId, kode_transaksi: code, total_bayar: subtotal };
    });
    return res.status(201).json({ success: true, order });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
});

    router.patch('/seller/orders/:id', verifyToken, ROLES.seller, async (req, res) => {
      try {
        const { status_pengiriman } = req.body;
        if (!['diproses', 'diantar'].includes(status_pengiriman)) return res.status(400).json({ success: false, message: 'Status pengiriman tidak valid.' });
        const result = await query(`UPDATE transaksi t
          JOIN depot_penjual d ON d.id_depot = t.id_depot
          SET t.status_pengiriman = ?
          WHERE t.id_transaksi = ? AND d.id_user = ? AND t.sales_channel = 'online'
            AND (t.status_bayar = 'lunas' OR (t.metode_bayar = 'cod' AND t.status_bayar = 'menunggu_bukti'))`,
        [status_pengiriman, req.params.id, req.user.id_user]);
        if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Pesanan lunas milik depot Anda tidak ditemukan.' });
        return res.json({ success: true });
      } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
      }
    });

    router.patch('/orders/:id/confirm', verifyToken, ROLES.buyer, async (req, res) => {
      try {
        const result = await query(`UPDATE transaksi SET status_pengiriman = 'selesai',
          status_bayar = CASE WHEN metode_bayar = 'cod' THEN 'lunas' ELSE status_bayar END
          WHERE id_transaksi = ? AND id_user = ? AND sales_channel = 'online' AND status_pengiriman = 'diantar'`,
        [req.params.id, req.user.id_user]);
        if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Pesanan yang dapat dikonfirmasi tidak ditemukan.' });
        return res.json({ success: true, message: 'Penerimaan pesanan dikonfirmasi.' });
      } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
      }
    });

    router.post('/orders/:id/reviews', verifyToken, ROLES.buyer, async (req, res) => {
      try {
        const rating = Number(req.body.rating);
        if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ success: false, message: 'Rating harus antara 1 dan 5.' });
        const rows = await query(`SELECT id_depot FROM transaksi WHERE id_transaksi = ?
          AND id_user = ? AND sales_channel = 'online' AND status_pengiriman = 'selesai'`,
        [req.params.id, req.user.id_user]);
        if (!rows[0]) return res.status(404).json({ success: false, message: 'Pesanan selesai milik Anda tidak ditemukan.' });
        await query('INSERT INTO product_reviews (id_transaksi, id_user, id_depot, rating, review) VALUES (?, ?, ?, ?, ?)',
          [req.params.id, req.user.id_user, rows[0].id_depot, rating, req.body.review || null]);
        return res.status(201).json({ success: true });
      } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'Pesanan ini sudah diberi ulasan.' });
        return res.status(500).json({ success: false, message: error.message });
      }
    });

    router.post('/seller/vouchers', verifyToken, ROLES.seller, async (req, res) => {
      try {
        const { code, discount_type, discount_value, minimum_order, starts_at, ends_at } = req.body;
        const discount = Number(discount_value);
        if (!code || !['fixed', 'percent'].includes(discount_type) || !Number.isFinite(discount) || discount <= 0
          || (discount_type === 'percent' && discount > 100) || !starts_at || !ends_at
          || new Date(ends_at) <= new Date(starts_at)) {
          return res.status(400).json({ success: false, message: 'Detail voucher tidak valid.' });
        }
        const depots = await query('SELECT id_depot FROM depot_penjual WHERE id_user = ?', [req.user.id_user]);
        if (!depots[0]) return res.status(404).json({ success: false, message: 'Depot tidak ditemukan.' });
        const result = await query(`INSERT INTO vouchers
          (id_depot, code, discount_type, discount_value, minimum_order, starts_at, ends_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [depots[0].id_depot, String(code).toUpperCase(), discount_type, discount, Number(minimum_order) || 0, starts_at, ends_at]);
        return res.status(201).json({ success: true, id_voucher: result.insertId });
      } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'Kode voucher sudah digunakan.' });
        return res.status(500).json({ success: false, message: error.message });
      }
    });
async function canAccessChat(user, otherId) {
  if (!Number.isInteger(otherId) || otherId === Number(user.id_user)) return false;
  if (user.role === 'pembeli') {
    const sellers = await query(`SELECT d.id_user FROM depot_penjual d
      WHERE d.id_user = ? AND d.status_verifikasi = 'verified'
        AND (EXISTS (SELECT 1 FROM seller_products sp WHERE sp.id_depot = d.id_depot AND sp.is_active = 1)
          OR EXISTS (SELECT 1 FROM transaksi t WHERE t.id_user = ? AND t.id_depot = d.id_depot))`,
    [otherId, user.id_user]);
    return sellers.length > 0;
  }
  if (user.role === 'penjual') {
    const buyers = await query(`SELECT u.id_user FROM users u
      WHERE u.id_user = ? AND u.role = 'pembeli'
        AND (EXISTS (SELECT 1 FROM chat_messages c WHERE c.id_buyer = u.id_user AND c.id_seller = ?)
          OR EXISTS (SELECT 1 FROM transaksi t JOIN depot_penjual d ON d.id_depot = t.id_depot
                    WHERE t.id_user = u.id_user AND d.id_user = ?))`,
    [otherId, user.id_user, user.id_user]);
    return buyers.length > 0;
  }
  return false;
}

router.get('/chat/:otherUserId', verifyToken, async (req, res) => {
  try {
    const otherId = Number(req.params.otherUserId);
    if (!Number.isInteger(otherId)) return res.status(400).json({ success: false, message: 'ID pengguna tidak valid.' });
    if (!await canAccessChat(req.user, otherId)) return res.status(403).json({ success: false, message: 'Percakapan ini tidak tersedia untuk akun Anda.' });
    const rows = await query(`SELECT * FROM chat_messages
      WHERE (id_buyer = ? AND id_seller = ?) OR (id_buyer = ? AND id_seller = ?)
      ORDER BY created_at ASC LIMIT 200`,
    [req.user.id_user, otherId, otherId, req.user.id_user]);
    return res.json({ success: true, data: rows });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/chat/:otherUserId', verifyToken, async (req, res) => {
  try {
    const otherId = Number(req.params.otherUserId);
    const message = String(req.body.message || '').trim();
    if (!Number.isInteger(otherId) || !message || message.length > 2000) return res.status(400).json({ success: false, message: 'Pesan tidak valid.' });
    if (!await canAccessChat(req.user, otherId)) return res.status(403).json({ success: false, message: 'Percakapan ini tidak tersedia untuk akun Anda.' });
    const buyerId = req.user.role === 'pembeli' ? req.user.id_user : otherId;
    const sellerId = req.user.role === 'penjual' ? req.user.id_user : otherId;
    const insert = await query(
      'INSERT INTO chat_messages (id_buyer, id_seller, sender_id, message) VALUES (?, ?, ?, ?)',
      [buyerId, sellerId, req.user.id_user, message]
    );
    return res.status(201).json({ success: true, id_message: insert.insertId });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/orders/:id/returns', verifyToken, ROLES.buyer, async (req, res) => {
  try {
    const { reason, description, evidence_url } = req.body;
    if (!reason || !description) return res.status(400).json({ success: false, message: 'Alasan dan keterangan retur wajib diisi.' });
    const orders = await query(`SELECT id_transaksi FROM transaksi
                                WHERE id_transaksi = ? AND id_user = ? AND sales_channel = 'online' AND status_pengiriman = 'selesai'`,
    [req.params.id, req.user.id_user]);
    if (!orders[0]) return res.status(404).json({ success: false, message: 'Pesanan selesai milik Anda tidak ditemukan.' });
    const existing = await query('SELECT id_return FROM order_returns WHERE id_transaksi = ? LIMIT 1', [req.params.id]);
    if (existing[0]) return res.status(409).json({ success: false, message: 'Pengajuan retur untuk pesanan ini sudah tercatat.' });
    const result = await query(
      'INSERT INTO order_returns (id_transaksi, id_user, reason, description, evidence_url) VALUES (?, ?, ?, ?, ?)',
      [req.params.id, req.user.id_user, reason, description, evidence_url || null]
    );
    return res.status(201).json({ success: true, id_return: result.insertId });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.get('/admin/returns', verifyToken, ROLES.admin, async (req, res) => {
  try {
    const rows = await query(`SELECT r.*, t.kode_transaksi, u.full_name AS buyer_name, d.nama_depot
      FROM order_returns r JOIN transaksi t ON t.id_transaksi = r.id_transaksi
      JOIN users u ON u.id_user = r.id_user JOIN depot_penjual d ON d.id_depot = t.id_depot
      ORDER BY r.created_at DESC`);
    return res.json({ success: true, data: rows });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.patch('/admin/returns/:id', verifyToken, ROLES.admin, async (req, res) => {
  try {
    const { status, admin_note } = req.body;
    if (!['ditinjau', 'disetujui', 'ditolak', 'selesai'].includes(status)) return res.status(400).json({ success: false, message: 'Status retur tidak valid.' });
    const result = await query('UPDATE order_returns SET status = ?, admin_note = ? WHERE id_return = ?', [status, admin_note || null, req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Pengajuan retur tidak ditemukan.' });
    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;

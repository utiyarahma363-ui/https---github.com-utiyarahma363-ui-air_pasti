const express = require('express');
const { query, transaction } = require('../config/db');
const { verifyToken } = require('./auth');

const router = express.Router();

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Akses tidak diizinkan untuk peran ini.' });
    }
    return next();
  };
}

async function getCourierProfile(idUser) {
  const rows = await query('SELECT * FROM courier_profiles WHERE id_user = ? LIMIT 1', [idUser]);
  return rows[0] || null;
}

async function getSellerDepot(idUser) {
  const rows = await query('SELECT * FROM depot_penjual WHERE id_user = ? LIMIT 1', [idUser]);
  return rows[0] || null;
}

router.get('/profile', verifyToken, requireRole('kurir'), async (req, res) => {
  try {
    const profile = await getCourierProfile(req.user.id_user);
    return res.json({ success: true, data: profile });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.patch('/profile', verifyToken, requireRole('kurir'), async (req, res) => {
  try {
    const profile = await getCourierProfile(req.user.id_user);
    if (!profile) return res.status(404).json({ success: false, message: 'Profil kurir belum tersedia.' });
    const allowed = {
      address: req.body.address,
      provinsi: req.body.provinsi,
      kabupaten_kota: req.body.kabupaten_kota,
      kecamatan: req.body.kecamatan,
      kelurahan: req.body.kelurahan,
      latitude: req.body.latitude,
      longitude: req.body.longitude,
      vehicle_type: req.body.vehicle_type,
      vehicle_brand: req.body.vehicle_brand,
      vehicle_plate: req.body.vehicle_plate,
      vehicle_capacity: req.body.vehicle_capacity,
      work_type: req.body.work_type,
      available_schedules: req.body.available_schedules,
      delivery_radius_km: req.body.delivery_radius_km,
      availability_status: req.body.availability_status
    };
    const fields = [];
    const values = [];
    for (const [key, value] of Object.entries(allowed)) {
      if (value !== undefined) {
        if (key === 'available_schedules') fields.push(`${key} = ?`), values.push(Array.isArray(value) ? JSON.stringify(value) : '[]');
        else fields.push(`${key} = ?`), values.push(value);
      }
    }
    if (!fields.length) return res.status(400).json({ success: false, message: 'Tidak ada data profil yang diperbarui.' });
    values.push(profile.id_courier_profile);
    await query(`UPDATE courier_profiles SET ${fields.join(', ')} WHERE id_courier_profile = ?`, values);
    return res.json({ success: true, message: 'Profil kurir diperbarui.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.get('/jobs', async (req, res) => {
  try {
    const filters = ["j.status = 'open'", "d.status_verifikasi = 'verified'"];
    const values = [];
    if (req.query.kecamatan) filters.push('j.delivery_area LIKE ?'), values.push(`%${req.query.kecamatan}%`);
    if (req.query.work_type) filters.push('j.work_type = ?'), values.push(req.query.work_type);
    if (req.query.payment_type) filters.push('j.payment_type = ?'), values.push(req.query.payment_type);
    if (req.query.vehicle_type) filters.push('(j.vehicle_type = ? OR j.vehicle_type = \'semua\')'), values.push(req.query.vehicle_type);
    const rows = await query(`
      SELECT j.*, d.nama_depot, d.alamat, d.kecamatan, d.kabupaten_kota, d.latitude, d.longitude, d.foto_depot
      FROM courier_jobs j JOIN depot_penjual d ON d.id_depot=j.id_depot
      WHERE ${filters.join(' AND ')}
      ORDER BY j.created_at DESC`, values);
    return res.json({ success: true, count: rows.length, data: rows });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/seller/jobs', verifyToken, requireRole('penjual'), async (req, res) => {
  try {
    const depot = await getSellerDepot(req.user.id_user);
    if (!depot) return res.status(404).json({ success: false, message: 'Profil depot belum tersedia.' });
    if (depot.status_verifikasi !== 'verified') return res.status(403).json({ success: false, message: 'Depot harus diverifikasi sebelum merekrut kurir.' });
    const { title, description, vehicle_type, work_type, schedules, delivery_area, payment_type, payment_details, required_couriers, requirements } = req.body;
    if (!title || !delivery_area || !payment_type) return res.status(400).json({ success: false, message: 'Nama lowongan, area kerja, dan sistem pembayaran wajib diisi.' });
    if (!['motor', 'mobil', 'angkut', 'semua'].includes(vehicle_type || 'semua')
      || !['sampingan', 'paruh_waktu', 'fleksibel', 'jadwal'].includes(work_type || 'fleksibel')
      || !['per_pengantaran', 'harian', 'mingguan', 'kesepakatan'].includes(payment_type)) {
      return res.status(400).json({ success: false, message: 'Pilihan kendaraan, pekerjaan, atau pembayaran tidak valid.' });
    }
    const required = Number(required_couriers);
    if (!Number.isInteger(required) || required < 1 || required > 100) return res.status(400).json({ success: false, message: 'Jumlah kurir harus antara 1 dan 100.' });
    const result = await query(`
      INSERT INTO courier_jobs
        (id_depot,title,description,vehicle_type,work_type,schedules,delivery_area,payment_type,payment_details,required_couriers,requirements)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [depot.id_depot, title, description || null, vehicle_type || 'semua', work_type || 'fleksibel',
      JSON.stringify(Array.isArray(schedules) ? schedules : []), delivery_area, payment_type, payment_details || null, required, requirements || null]);
    return res.status(201).json({ success: true, id_job: result.insertId });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.get('/seller/jobs', verifyToken, requireRole('penjual'), async (req, res) => {
  try {
    const depot = await getSellerDepot(req.user.id_user);
    if (!depot) return res.status(404).json({ success: false, message: 'Profil depot belum tersedia.' });
    const rows = await query('SELECT * FROM courier_jobs WHERE id_depot = ? ORDER BY created_at DESC', [depot.id_depot]);
    return res.json({ success: true, data: rows });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/applications', verifyToken, requireRole('kurir'), async (req, res) => {
  try {
    const profile = await getCourierProfile(req.user.id_user);
    if (!profile) return res.status(404).json({ success: false, message: 'Profil kurir belum tersedia.' });
    if (profile.status_verifikasi !== 'verified') return res.status(403).json({ success: false, message: 'Kurir harus diverifikasi sebelum melamar.' });
    const jobId = Number(req.body.id_job);
    if (!Number.isInteger(jobId)) return res.status(400).json({ success: false, message: 'Lowongan tidak valid.' });
    const result = await query(
      'INSERT IGNORE INTO courier_applications (id_job,id_courier_profile,application_note,status) VALUES (?, ?, ?, \'pending\')',
      [jobId, profile.id_courier_profile, req.body.application_note || null]
    );
    if (!result.affectedRows) return res.status(409).json({ success: false, message: 'Lamaran untuk lowongan ini sudah ada.' });
    return res.status(201).json({ success: true, id_application: result.insertId });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.get('/applications', verifyToken, requireRole('kurir'), async (req, res) => {
  try {
    const profile = await getCourierProfile(req.user.id_user);
    if (!profile) return res.json({ success: true, data: [] });
    const rows = await query(`
      SELECT a.*, j.title, j.payment_type, j.payment_details, j.status AS job_status,
             d.nama_depot, d.kecamatan, d.kabupaten_kota
      FROM courier_applications a JOIN courier_jobs j ON j.id_job=a.id_job
      JOIN depot_penjual d ON d.id_depot=j.id_depot
      WHERE a.id_courier_profile=? ORDER BY a.created_at DESC`, [profile.id_courier_profile]);
    return res.json({ success: true, data: rows });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.patch('/applications/:id/withdraw', verifyToken, requireRole('kurir'), async (req, res) => {
  try {
    const profile = await getCourierProfile(req.user.id_user);
    if (!profile) return res.status(404).json({ success: false, message: 'Profil kurir belum tersedia.' });
    const result = await query(
      "UPDATE courier_applications SET status='withdrawn' WHERE id_application=? AND id_courier_profile=? AND status IN ('pending','reviewed')",
      [req.params.id, profile.id_courier_profile]
    );
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Lamaran tidak dapat ditarik.' });
    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.get('/seller/applications', verifyToken, requireRole('penjual'), async (req, res) => {
  try {
    const depot = await getSellerDepot(req.user.id_user);
    if (!depot) return res.status(404).json({ success: false, message: 'Profil depot belum tersedia.' });
    const rows = await query(`
      SELECT a.*, j.title AS job_title, cp.id_user AS courier_user_id,
             u.full_name, u.phone_number, u.email, cp.vehicle_type, cp.vehicle_brand,
             cp.vehicle_plate, cp.work_type, cp.status_verifikasi, cp.availability_status
      FROM courier_applications a JOIN courier_jobs j ON j.id_job=a.id_job
      JOIN courier_profiles cp ON cp.id_courier_profile=a.id_courier_profile
      JOIN users u ON u.id_user=cp.id_user
      WHERE j.id_depot=? ORDER BY a.created_at DESC`, [depot.id_depot]);
    return res.json({ success: true, data: rows });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.patch('/seller/applications/:id', verifyToken, requireRole('penjual'), async (req, res) => {
  try {
    const status = req.body.status;
    if (!['reviewed', 'accepted', 'rejected'].includes(status)) return res.status(400).json({ success: false, message: 'Status lamaran tidak valid.' });
    const depot = await getSellerDepot(req.user.id_user);
    if (!depot) return res.status(404).json({ success: false, message: 'Profil depot belum tersedia.' });
    await transaction(async (connection) => {
      const [rows] = await connection.query(`
        SELECT a.id_application,a.id_courier_profile
        FROM courier_applications a JOIN courier_jobs j ON j.id_job=a.id_job
        WHERE a.id_application=? AND j.id_depot=? FOR UPDATE`, [req.params.id, depot.id_depot]);
      if (!rows[0]) {
        const error = new Error('Lamaran tidak ditemukan untuk depot Anda.');
        error.statusCode = 404;
        throw error;
      }
      await connection.query(
        'UPDATE courier_applications SET status=?, reviewed_by=?, review_note=? WHERE id_application=?',
        [status, req.user.id_user, req.body.review_note || null, req.params.id]
      );
      if (status === 'accepted') {
        await connection.query(
          'INSERT IGNORE INTO depot_couriers (id_depot,id_courier_profile,status) VALUES (?, ?, \'active\')',
          [depot.id_depot, rows[0].id_courier_profile]
        );
      }
    });
    return res.json({ success: true });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
});

router.get('/seller/couriers', verifyToken, requireRole('penjual'), async (req, res) => {
  try {
    const depot = await getSellerDepot(req.user.id_user);
    if (!depot) return res.status(404).json({ success: false, message: 'Profil depot belum tersedia.' });
    const rows = await query(`
      SELECT dc.*, cp.*, u.full_name, u.email, u.phone_number
      FROM depot_couriers dc JOIN courier_profiles cp ON cp.id_courier_profile=dc.id_courier_profile
      JOIN users u ON u.id_user=cp.id_user
      WHERE dc.id_depot=? ORDER BY dc.joined_at DESC`, [depot.id_depot]);
    return res.json({ success: true, data: rows });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.patch('/seller/couriers/:id', verifyToken, requireRole('penjual'), async (req, res) => {
  try {
    const status = req.body.status;
    if (!['active', 'inactive', 'suspended'].includes(status)) return res.status(400).json({ success: false, message: 'Status kemitraan tidak valid.' });
    const depot = await getSellerDepot(req.user.id_user);
    if (!depot) return res.status(404).json({ success: false, message: 'Profil depot belum tersedia.' });
    const result = await query(
      'UPDATE depot_couriers SET status=? WHERE id_depot_courier=? AND id_depot=?',
      [status, req.params.id, depot.id_depot]
    );
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Kurir depot tidak ditemukan.' });
    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/seller/assignments', verifyToken, requireRole('penjual'), async (req, res) => {
  try {
    const depot = await getSellerDepot(req.user.id_user);
    if (!depot) return res.status(404).json({ success: false, message: 'Profil depot belum tersedia.' });
    const idTransaksi = Number(req.body.id_transaksi);
    const idCourierProfile = Number(req.body.id_courier_profile);
    if (!Number.isInteger(idTransaksi) || !Number.isInteger(idCourierProfile)) return res.status(400).json({ success: false, message: 'Pesanan atau kurir tidak valid.' });
    const result = await transaction(async (connection) => {
      const [orders] = await connection.query(
        'SELECT id_transaksi FROM transaksi WHERE id_transaksi=? AND id_depot=? FOR UPDATE',
        [idTransaksi, depot.id_depot]
      );
      if (!orders[0]) {
        const error = new Error('Pesanan tidak ditemukan pada depot Anda.');
        error.statusCode = 404;
        throw error;
      }
      const [partners] = await connection.query(
        'SELECT id_depot_courier FROM depot_couriers WHERE id_depot=? AND id_courier_profile=? AND status=\'active\'',
        [depot.id_depot, idCourierProfile]
      );
      if (!partners[0]) {
        const error = new Error('Kurir bukan mitra aktif depot Anda.');
        error.statusCode = 400;
        throw error;
      }
      const [existing] = await connection.query('SELECT id_assignment FROM courier_assignments WHERE id_transaksi=? FOR UPDATE', [idTransaksi]);
      if (existing[0]) {
        const error = new Error('Pesanan sudah memiliki penugasan kurir.');
        error.statusCode = 409;
        throw error;
      }
      const [insert] = await connection.query(
        `INSERT INTO courier_assignments
          (id_transaksi,id_depot,id_courier_profile,status,offered_at)
         VALUES (?, ?, ?, 'offered', NOW())`,
        [idTransaksi, depot.id_depot, idCourierProfile]
      );
      await connection.query(
        'INSERT INTO courier_delivery_history (id_assignment,status,note,actor_id) VALUES (?, \'offered\', ?, ?)',
        [insert.insertId, 'Tugas ditawarkan oleh depot.', req.user.id_user]
      );
      return insert.insertId;
    });
    return res.status(201).json({ success: true, id_assignment: result });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
});

router.get('/assignments', verifyToken, requireRole('kurir'), async (req, res) => {
  try {
    const profile = await getCourierProfile(req.user.id_user);
    if (!profile) return res.json({ success: true, data: [] });
    const rows = await query(`
      SELECT ca.*, t.kode_transaksi,t.alamat_antar,t.latitude_antar,t.longitude_antar,t.status_pengiriman,
             d.nama_depot,d.alamat AS alamat_depot
      FROM courier_assignments ca JOIN transaksi t ON t.id_transaksi=ca.id_transaksi
      JOIN depot_penjual d ON d.id_depot=ca.id_depot
      WHERE ca.id_courier_profile=? ORDER BY ca.created_at DESC`, [profile.id_courier_profile]);
    return res.json({ success: true, data: rows });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.patch('/assignments/:id/status', verifyToken, requireRole('kurir'), async (req, res) => {
  try {
    const status = req.body.status;
    const allowed = ['accepted', 'picked_up', 'on_delivery', 'delivered', 'failed', 'cancelled'];
    if (!allowed.includes(status)) return res.status(400).json({ success: false, message: 'Status penugasan tidak valid.' });
    const profile = await getCourierProfile(req.user.id_user);
    if (!profile) return res.status(404).json({ success: false, message: 'Profil kurir belum tersedia.' });
    await transaction(async (connection) => {
      const [rows] = await connection.query(
        'SELECT * FROM courier_assignments WHERE id_assignment=? AND id_courier_profile=? FOR UPDATE',
        [req.params.id, profile.id_courier_profile]
      );
      if (!rows[0]) {
        const error = new Error('Tugas pengantaran tidak ditemukan.');
        error.statusCode = 404;
        throw error;
      }
      const timestampField = status === 'accepted' ? 'accepted_at'
        : status === 'picked_up' ? 'picked_up_at'
          : status === 'delivered' ? 'delivered_at' : null;
      const fields = ['status=?'];
      const values = [status];
      if (timestampField) fields.push(`${timestampField}=NOW()`);
      if (status === 'failed') fields.push('failure_reason=?'), values.push(req.body.failure_reason || null);
      values.push(req.params.id);
      await connection.query(
        `UPDATE courier_assignments SET ${fields.join(',')} WHERE id_assignment=?`,
        values
      );
      await connection.query(
        'INSERT INTO courier_delivery_history (id_assignment,status,note,actor_id) VALUES (?, ?, ?, ?)',
        [req.params.id, status, req.body.note || null, req.user.id_user]
      );
      await connection.query(
        `UPDATE transaksi SET status_pengiriman=? WHERE id_transaksi=?`,
        [status === 'delivered' ? 'selesai' : status === 'cancelled' ? 'dibatalkan' : status === 'picked_up' || status === 'on_delivery' ? 'diantar' : 'diproses', rows[0].id_transaksi]
      );
    });
    return res.json({ success: true });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
});

router.get('/earnings', verifyToken, requireRole('kurir'), async (req, res) => {
  try {
    const profile = await getCourierProfile(req.user.id_user);
    if (!profile) return res.json({ success: true, data: [] });
    const rows = await query(
      'SELECT * FROM courier_earnings WHERE id_courier_profile=? ORDER BY created_at DESC',
      [profile.id_courier_profile]
    );
    return res.json({ success: true, data: rows });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.get('/admin/pending-profiles', verifyToken, requireRole('admin'), async (req, res) => {
  try {
    const rows = await query(`
      SELECT cp.*, u.full_name,u.email,u.phone_number
      FROM courier_profiles cp JOIN users u ON u.id_user=cp.id_user
      WHERE cp.status_verifikasi='pending' ORDER BY cp.created_at`);
    return res.json({ success: true, data: rows });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.patch('/admin/profiles/:id/status', verifyToken, requireRole('admin'), async (req, res) => {
  try {
    const status = req.body.status;
    if (!['verified', 'rejected'].includes(status)) return res.status(400).json({ success: false, message: 'Status verifikasi tidak valid.' });
    const result = await query(
      'UPDATE courier_profiles SET status_verifikasi=?, rejection_reason=? WHERE id_courier_profile=?',
      [status, req.body.rejection_reason || null, req.params.id]
    );
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Profil kurir tidak ditemukan.' });
    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;

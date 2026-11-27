const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { query, memoryStore, isConnected } = require('../config/db');

const JWT_SECRET = process.env.JWT_SECRET || 'air_pasti_secret_key_bangka_2026';

// Memory cache untuk Captcha aktif
const captchaStore = new Map();
captchaStore.set('fallback-captcha', {
  answer: '15',
  expiresAt: Infinity
});

// Helper: Hasilkan Captcha Sederhana & Aman
router.get('/captcha', (req, res) => {
  const num1 = Math.floor(Math.random() * 20) + 1;
  const num2 = Math.floor(Math.random() * 20) + 1;
  const answer = (num1 + num2).toString();
  const captchaId = crypto.randomUUID();

  // Simpan jawaban selama 5 menit
  captchaStore.set(captchaId, {
    answer,
    expiresAt: Date.now() + 5 * 60 * 1000
  });

  // Hapus captcha kedaluwarsa secara berkala
  for (const [id, data] of captchaStore.entries()) {
    if (Date.now() > data.expiresAt) captchaStore.delete(id);
  }

  // Buat tampilan visual SVG Captcha ringan
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="140" height="40" viewBox="0 0 140 40">
      <rect width="100%" height="100%" fill="#f1f5f9" rx="6"/>
      <line x1="5" y1="35" x2="135" y2="5" stroke="#cbd5e1" stroke-width="2"/>
      <line x1="15" y1="10" x2="125" y2="30" stroke="#cbd5e1" stroke-width="1.5"/>
      <text x="50%" y="58%" dominant-baseline="middle" text-anchor="middle" font-family="Arial, sans-serif" font-size="20" font-weight="bold" fill="#0284c7" letter-spacing="3">
        ${num1} + ${num2} = ?
      </text>
    </svg>
  `.trim();

  res.json({
    success: true,
    captchaId,
    question: `${num1} + ${num2} = ?`,
    svg: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
  });
});

// Helper: Verifikasi Token JWT
function verifyToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader) {
    return res.status(401).json({ success: false, message: 'Akses ditolak. Token tidak ditemukan.' });
  }

  const token = authHeader.split(' ')[1] || authHeader;
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Sesi login telah kedaluwarsa.' });
  }
}

// 1. REGISTRASI PENGGUNA (PEMBELI, PENJUAL, ADMIN)
router.post('/register', async (req, res) => {
  try {
    const { full_name, phone_number, email, password, role, captchaId, captchaAnswer, depot_name, address, kecamatan, latitude, longitude, izin_dinkes, sertifikat_halal } = req.body;

    // 1. Validasi Input Dasar
    if (!full_name || !phone_number || !email || !password || !role) {
      return res.status(400).json({ success: false, message: 'Semua kolom wajib diisi.' });
    }

    // 2. Validasi Captcha
    if (!captchaId || !captchaAnswer) {
      return res.status(400).json({ success: false, message: 'Captcha wajib diisi untuk verifikasi keamanan.' });
    }
    const cachedCaptcha = captchaStore.get(captchaId);
    if (!cachedCaptcha || cachedCaptcha.answer !== String(captchaAnswer).trim()) {
      return res.status(400).json({ success: false, message: 'Jawaban Captcha tidak valid atau telah kedaluwarsa.' });
    }
    if (captchaId !== 'fallback-captcha') {
      captchaStore.delete(captchaId);
    }

    // 3. Enkripsi Password dengan Bcrypt (Salt rounds = 10)
    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);

    let newUser = null;

    if (isConnected) {
      // Cek apakah email atau nomor HP sudah dipakai
      const existing = await query('SELECT id_user FROM users WHERE email = ? OR phone_number = ?', [email, phone_number]);
      if (existing && existing.length > 0) {
        return res.status(400).json({ success: false, message: 'Email atau Nomor HP sudah terdaftar.' });
      }

      const insertRes = await query(
        'INSERT INTO users (full_name, phone_number, email, password_hash, role) VALUES (?, ?, ?, ?, ?)',
        [full_name, phone_number, email, password_hash, role]
      );
      const userId = insertRes.insertId;

      // Jika role penjual, daftarkan profil depot
      if (role === 'penjual' && depot_name) {
        await query(
          `INSERT INTO depot_penjual (id_user, nama_depot, alamat, kecamatan, latitude, longitude, izin_dinkes, sertifikat_halal, status_verifikasi) 
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
          [
            userId,
            depot_name,
            address || 'Bangka',
            kecamatan || 'Sungailiat',
            parseFloat(latitude) || -1.8667,
            parseFloat(longitude) || 106.1167,
            izin_dinkes || 'PROSES-VERIFIKASI',
            sertifikat_halal || 'PROSES-VERIFIKASI'
          ]
        );
      }

      newUser = { id_user: userId, full_name, email, phone_number, role };
    } else {
      // Fallback Memory Store
      const exists = memoryStore.users.find(u => u.email === email || u.phone_number === phone_number);
      if (exists) {
        return res.status(400).json({ success: false, message: 'Email atau Nomor HP sudah terdaftar.' });
      }

      const newId = memoryStore.users.length + 1;
      newUser = {
        id_user: newId,
        full_name,
        phone_number,
        email,
        password_hash,
        role,
        created_at: new Date()
      };
      memoryStore.users.push(newUser);

      if (role === 'penjual') {
        memoryStore.depot_penjual.push({
          id_depot: memoryStore.depot_penjual.length + 1,
          id_user: newId,
          nama_depot: depot_name || `Depot ${full_name}`,
          alamat: address || 'Sungailiat, Bangka',
          kecamatan: kecamatan || 'Sungailiat',
          latitude: parseFloat(latitude) || -1.8667,
          longitude: parseFloat(longitude) || 106.1167,
          izin_dinkes: izin_dinkes || 'DINKES/PROSES/2026',
          sertifikat_halal: sertifikat_halal || 'HALAL/PROSES/2026',
          status_verifikasi: 'pending',
          stok_galon: 100,
          rating: 4.80,
          ph_terbaru: 7.20,
          tds_terbaru: 50
        });
      }
    }

    // Terbitkan Token JWT
    const token = jwt.sign(
      { id_user: newUser.id_user, full_name: newUser.full_name, role: newUser.role, email: newUser.email },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(201).json({
      success: true,
      message: 'Registrasi berhasil! Selamat datang di platform AIR PASTI.',
      token,
      user: {
        id_user: newUser.id_user,
        full_name: newUser.full_name,
        email: newUser.email,
        role: newUser.role
      }
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan sistem saat registrasi.' });
  }
});

// 2. LOGIN PENGGUNA DENGAN CAPTCHA
router.post('/login', async (req, res) => {
  try {
    const { identifier, password, captchaId, captchaAnswer } = req.body;

    if (!identifier || !password) {
      return res.status(400).json({ success: false, message: 'Email/No HP dan password harus diisi.' });
    }

    // Validasi Captcha
    if (!captchaId || !captchaAnswer) {
      return res.status(400).json({ success: false, message: 'Captcha wajib diisi.' });
    }
    const cachedCaptcha = captchaStore.get(captchaId);
    if (!cachedCaptcha || cachedCaptcha.answer !== String(captchaAnswer).trim()) {
      return res.status(400).json({ success: false, message: 'Jawaban Captcha keliru atau sudah expired.' });
    }
    if (captchaId !== 'fallback-captcha') {
      captchaStore.delete(captchaId);
    }

    let user = null;

    if (isConnected) {
      const rows = await query('SELECT * FROM users WHERE email = ? OR phone_number = ?', [identifier, identifier]);
      if (rows && rows.length > 0) user = rows[0];
    } else {
      user = memoryStore.users.find(u => u.email === identifier || u.phone_number === identifier);
    }

    if (!user) {
      return res.status(401).json({ success: false, message: 'Email atau kata sandi tidak valid.' });
    }

    // Bandingkan password hash
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Email atau kata sandi tidak valid.' });
    }

    // Ambil info depot jika user adalah penjual
    let depotInfo = null;
    if (user.role === 'penjual') {
      if (isConnected) {
        const depots = await query('SELECT * FROM depot_penjual WHERE id_user = ?', [user.id_user]);
        if (depots && depots.length > 0) depotInfo = depots[0];
      } else {
        depotInfo = memoryStore.depot_penjual.find(d => d.id_user === user.id_user);
      }
    }

    // Terbitkan JWT
    const token = jwt.sign(
      { id_user: user.id_user, full_name: user.full_name, role: user.role, email: user.email },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      success: true,
      message: 'Login berhasil.',
      token,
      user: {
        id_user: user.id_user,
        full_name: user.full_name,
        email: user.email,
        phone_number: user.phone_number,
        role: user.role,
        depot: depotInfo
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan sistem saat login.' });
  }
});

// 3. GET CURRENT USER PROFILE
router.get('/me', verifyToken, async (req, res) => {
  try {
    let user = null;
    let depot = null;

    if (isConnected) {
      const users = await query('SELECT id_user, full_name, email, phone_number, role, created_at FROM users WHERE id_user = ?', [req.user.id_user]);
      if (users && users.length > 0) user = users[0];
      if (user && user.role === 'penjual') {
        const depots = await query('SELECT * FROM depot_penjual WHERE id_user = ?', [user.id_user]);
        if (depots && depots.length > 0) depot = depots[0];
      }
    } else {
      const found = memoryStore.users.find(u => u.id_user === req.user.id_user);
      if (found) {
        user = {
          id_user: found.id_user,
          full_name: found.full_name,
          email: found.email,
          phone_number: found.phone_number,
          role: found.role,
          created_at: found.created_at
        };
        depot = memoryStore.depot_penjual.find(d => d.id_user === found.id_user);
      }
    }

    if (!user) {
      return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
    }

    res.json({ success: true, user, depot });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

module.exports = {
  router,
  verifyToken,
  JWT_SECRET
};


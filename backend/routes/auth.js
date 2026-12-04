const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { query, transaction } = require('../config/db');

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error('JWT_SECRET must be set in the backend environment.');
}

const captchaStore = new Map();
const CAPTCHA_TTL_MS = 2 * 60 * 1000;

function getCaptchaConfig() {
  const siteKey = process.env.TURNSTILE_SITE_KEY?.trim() || '';
  const secretKey = process.env.TURNSTILE_SECRET_KEY?.trim() || '';
  if (Boolean(siteKey) !== Boolean(secretKey)) {
    return { error: 'Konfigurasi Turnstile belum lengkap. Atur TURNSTILE_SITE_KEY dan TURNSTILE_SECRET_KEY.' };
  }
  if (siteKey && secretKey) return { siteKey, secretKey };
  if (process.env.NODE_ENV === 'production') {
    return { error: 'CAPTCHA belum dikonfigurasi. Hubungi administrator.' };
  }
  return { developmentFallback: true };
}

function captchaUnavailable(message) {
  const error = new Error(message);
  error.statusCode = 503;
  return error;
}

router.get('/captcha', (req, res) => {
  const config = getCaptchaConfig();
  if (config.error) return res.status(503).json({ success: false, message: config.error });
  if (!config.developmentFallback) {
    return res.json({ success: true, provider: 'turnstile', siteKey: config.siteKey });
  }

  const num1 = Math.floor(Math.random() * 20) + 1;
  const num2 = Math.floor(Math.random() * 20) + 1;
  const answer = (num1 + num2).toString();
  const captchaId = crypto.randomUUID();

  captchaStore.set(captchaId, {
    answer,
    expiresAt: Date.now() + CAPTCHA_TTL_MS
  });

  for (const [id, data] of captchaStore.entries()) {
    if (Date.now() > data.expiresAt) captchaStore.delete(id);
  }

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
    provider: 'math',
    captchaId,
    question: `${num1} + ${num2} = ?`,
    expiresIn: CAPTCHA_TTL_MS,
    svg: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
  });
});

async function verifyCaptcha(req, { captchaId, captchaAnswer, humanConfirmed, website, turnstileToken }) {
  const config = getCaptchaConfig();
  if (config.error) throw captchaUnavailable(config.error);
  if (!config.developmentFallback) {
    if (website || !turnstileToken) return false;
    const body = new URLSearchParams({
      secret: config.secretKey,
      response: turnstileToken
    });
    if (req.ip) body.set('remoteip', req.ip);

    let response;
    try {
      response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
        signal: AbortSignal.timeout(8000)
      });
    } catch (error) {
      throw captchaUnavailable('Layanan CAPTCHA tidak dapat dihubungi. Coba lagi nanti.');
    }
    if (!response.ok) {
      throw captchaUnavailable('Layanan CAPTCHA sedang mengalami gangguan. Coba lagi nanti.');
    }

    let verification;
    try {
      verification = await response.json();
    } catch (error) {
      throw captchaUnavailable('Respons layanan CAPTCHA tidak valid. Coba lagi nanti.');
    }
    if (!verification.success) return false;

    const expectedHostnames = (process.env.TURNSTILE_EXPECTED_HOSTNAMES || '')
      .split(',')
      .map((hostname) => hostname.trim().toLowerCase())
      .filter(Boolean);
    if (expectedHostnames.length && !expectedHostnames.includes(String(verification.hostname || '').toLowerCase())) {
      return false;
    }
    return true;
  }

  if (!captchaId || !captchaAnswer) return false;
  const challenge = captchaStore.get(captchaId);
  captchaStore.delete(captchaId);
  return Boolean(!website && humanConfirmed === true && challenge && Date.now() <= challenge.expiresAt
    && challenge.answer === String(captchaAnswer).trim());
}

// Helper: Verifikasi token JWT dan status akun terkini dari MySQL.
async function verifyToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader) {
    return res.status(401).json({ success: false, message: 'Akses ditolak. Token tidak ditemukan.' });
  }

  const token = authHeader.split(' ')[1] || authHeader;
  let decoded;
  try {
    decoded = jwt.verify(token, JWT_SECRET);
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Sesi login telah kedaluwarsa.' });
  }
  const userId = Number(decoded.id_user);
  if (!Number.isSafeInteger(userId) || userId <= 0) {
    return res.status(401).json({ success: false, message: 'Token login tidak valid.' });
  }

  let users;
  try {
    users = await query(
      'SELECT id_user,full_name,email,role,is_active FROM users WHERE id_user=?',
      [userId]
    );
  } catch (error) {
    console.error('Unable to validate authenticated user:', error.message);
    return res.status(503).json({ success: false, message: 'Status akun tidak dapat diverifikasi. Coba lagi nanti.' });
  }

  const user = users[0];
  if (!user || Number(user.is_active) !== 1) {
    return res.status(401).json({ success: false, message: 'Akun tidak ditemukan atau sudah dinonaktifkan.' });
  }
  req.user = {
    id_user: user.id_user,
    full_name: user.full_name,
    email: user.email,
    role: user.role
  };
  return next();
}

// 1. REGISTRASI PENGGUNA (PEMBELI, PENJUAL, ADMIN)
router.post('/register', async (req, res) => {
  try {
    const { full_name, phone_number, email, password, password_confirmation, role, captchaId, captchaAnswer, humanConfirmed, website, turnstileToken,
      depot_name, address, kecamatan, latitude, longitude, izin_dinkes, sertifikat_halal,
      provinsi, kabupaten_kota, kelurahan, kode_pos, deskripsi, nomor_telepon_depot,
      vehicle_type, vehicle_brand, vehicle_plate, vehicle_capacity, work_type, available_schedules,
      delivery_radius_km, courier_address } = req.body;
    const fullName = typeof full_name === 'string' ? full_name.trim() : '';
    const phoneNumber = typeof phone_number === 'string' ? phone_number.trim() : '';
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const normalizedRole = typeof role === 'string' ? role.trim() : '';

    // 1. Validasi Input Dasar
    if (!fullName || !phoneNumber || !normalizedEmail || typeof password !== 'string' || !normalizedRole) {
      return res.status(400).json({ success: false, message: 'Semua kolom wajib diisi.' });
    }
    if (!['pembeli', 'penjual', 'kurir'].includes(normalizedRole)) {
      return res.status(400).json({ success: false, message: 'Role pendaftaran hanya pembeli, penjual, atau kurir.' });
    }
    if (typeof password_confirmation !== 'string' || password_confirmation !== password) {
      return res.status(400).json({ success: false, message: 'Konfirmasi password tidak sesuai.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ success: false, message: 'Password minimal 8 karakter.' });
    }
    if (fullName.length > 150 || phoneNumber.length > 30 || normalizedEmail.length > 100
      || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({ success: false, message: 'Nama, email, atau nomor telepon tidak valid.' });
    }
    if (!/^(\+62|62|0)8[1-9][0-9]{6,11}$/.test(phoneNumber)) {
      return res.status(400).json({ success: false, message: 'Nomor telepon harus menggunakan format Indonesia yang valid.' });
    }
    if (normalizedRole === 'penjual' && (!depot_name || !address || !kecamatan
      || !Number.isFinite(Number(latitude)) || !Number.isFinite(Number(longitude)))) {
      return res.status(400).json({ success: false, message: 'Profil depot dan koordinat wajib diisi untuk pendaftaran penjual.' });
    }

    // 2. Validasi Captcha
    if (!await verifyCaptcha(req, { captchaId, captchaAnswer, humanConfirmed, website, turnstileToken })) {
      return res.status(400).json({ success: false, message: 'Jawaban Captcha tidak valid atau telah kedaluwarsa.' });
    }

    // 3. Enkripsi Password dengan Bcrypt (Salt rounds = 10)
    const passwordHash = await bcrypt.hash(password, 10);

    const newUser = await transaction(async (connection) => {
      const [existing] = await connection.query(
        'SELECT id_user FROM users WHERE email = ? OR phone_number = ? FOR UPDATE',
        [normalizedEmail, phoneNumber]
      );
      if (existing.length) {
        const duplicateError = new Error('Email atau Nomor HP sudah terdaftar.');
        duplicateError.statusCode = 409;
        throw duplicateError;
      }

      const [insertRes] = await connection.query(
        'INSERT INTO users (full_name, phone_number, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, ?, 1)',
        [fullName, phoneNumber, normalizedEmail, passwordHash, normalizedRole]
      );
      if (normalizedRole === 'penjual') {
        await connection.query(
          `INSERT INTO depot_penjual
            (id_user, nama_depot, alamat, kecamatan, provinsi, kabupaten_kota, kelurahan, kode_pos,
             deskripsi, nomor_telepon_depot, latitude, longitude, izin_dinkes, sertifikat_halal, status_verifikasi)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
          [insertRes.insertId, depot_name, address, kecamatan, provinsi || null, kabupaten_kota || null, kelurahan || null,
           kode_pos || null, deskripsi || null, nomor_telepon_depot || null, Number(latitude), Number(longitude),
          izin_dinkes || 'Belum diverifikasi', sertifikat_halal || 'Belum diverifikasi']
        );
      }
      if (normalizedRole === 'kurir') {
        if (!courier_address || !['motor', 'mobil', 'angkut'].includes(vehicle_type)
          || !['sampingan', 'paruh_waktu', 'fleksibel', 'jadwal'].includes(work_type || 'fleksibel')) {
          const invalid = new Error('Alamat tinggal, jenis kendaraan, dan jenis pekerjaan kurir wajib diisi.');
          invalid.statusCode = 400;
          throw invalid;
        }
        const scheduleJson = Array.isArray(available_schedules) ? JSON.stringify(available_schedules) : '[]';
        await connection.query(
          `INSERT INTO courier_profiles
            (id_user,address,provinsi,kabupaten_kota,kecamatan,kelurahan,latitude,longitude,
             vehicle_type,vehicle_brand,vehicle_plate,vehicle_capacity,work_type,available_schedules,
             delivery_radius_km,status_verifikasi,availability_status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'tidak_tersedia')`,
          [insertRes.insertId, courier_address, provinsi || null, kabupaten_kota || null, kecamatan || null,
           kelurahan || null, latitude !== undefined && Number.isFinite(Number(latitude)) ? Number(latitude) : null,
           longitude !== undefined && Number.isFinite(Number(longitude)) ? Number(longitude) : null,
           vehicle_type, vehicle_brand || null, vehicle_plate || null, vehicle_capacity || null,
           work_type || 'fleksibel', scheduleJson, Number(delivery_radius_km) > 0 ? Number(delivery_radius_km) : 10]
        );
      }
      return { id_user: insertRes.insertId, full_name: fullName, email: normalizedEmail, phone_number: phoneNumber, role: normalizedRole };
    });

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
    if (error.statusCode === 409 || error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, message: 'Email atau nomor HP sudah terdaftar.' });
    }
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    console.error('Register error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan sistem saat registrasi.' });
  }
});

// 2. LOGIN PENGGUNA DENGAN CAPTCHA
router.post('/login', async (req, res) => {
  try {
    const { identifier, password, captchaId, captchaAnswer, humanConfirmed, website, turnstileToken } = req.body;
    const normalizedIdentifier = typeof identifier === 'string' ? identifier.trim() : '';

    if (!normalizedIdentifier || typeof password !== 'string' || !password) {
      return res.status(400).json({ success: false, message: 'Email/No HP dan password harus diisi.' });
    }

    // Validasi Captcha
    if (!await verifyCaptcha(req, { captchaId, captchaAnswer, humanConfirmed, website, turnstileToken })) {
      return res.status(400).json({ success: false, message: 'Jawaban Captcha keliru atau sudah expired.' });
    }

    const rows = await query(
      'SELECT * FROM users WHERE (email = ? OR phone_number = ?) AND is_active = 1 LIMIT 1',
      [normalizedIdentifier.toLowerCase(), normalizedIdentifier]
    );
    const user = rows[0];

    if (!user) {
      return res.status(401).json({ success: false, message: 'Email atau kata sandi tidak valid.' });
    }

    // Bandingkan password hash
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Email atau kata sandi tidak valid.' });
    }

    // Ambil info depot jika user adalah penjual
    const depots = user.role === 'penjual'
      ? await query('SELECT * FROM depot_penjual WHERE id_user = ? LIMIT 1', [user.id_user])
      : [];
    const depotInfo = depots[0] || null;
    const courierProfiles = user.role === 'kurir'
      ? await query('SELECT * FROM courier_profiles WHERE id_user = ? LIMIT 1', [user.id_user])
      : [];
    const courierProfile = courierProfiles[0] || null;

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
        depot: depotInfo,
        courierProfile
      }
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    console.error('Login error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan sistem saat login.' });
  }
});

// 3. GET CURRENT USER PROFILE
router.get('/me', verifyToken, async (req, res) => {
  try {
    let user = null;
    let depot = null;

    const users = await query(
      'SELECT id_user, full_name, email, phone_number, role, created_at FROM users WHERE id_user = ? AND is_active = 1',
      [req.user.id_user]
    );
    user = users[0] || null;
    if (user && user.role === 'penjual') {
      const depots = await query('SELECT * FROM depot_penjual WHERE id_user = ?', [user.id_user]);
      depot = depots[0] || null;
    }
    let courierProfile = null;
    if (user && user.role === 'kurir') {
      const profiles = await query('SELECT * FROM courier_profiles WHERE id_user = ? LIMIT 1', [user.id_user]);
      courierProfile = profiles[0] || null;
    }

    if (!user) {
      return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
    }

    res.json({ success: true, user, depot, courierProfile });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

module.exports = {
  router,
  verifyToken,
  JWT_SECRET
};


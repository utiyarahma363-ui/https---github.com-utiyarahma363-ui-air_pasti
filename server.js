require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const { initDatabase } = require('./config/db');
const { router: authRouter } = require('./routes/auth');
const { router: geospatialRouter } = require('./routes/geospatial');
const marketplaceRouter = require('./routes/marketplace');
const shippingRouter = require('./routes/shipping');
const ordersRouter = require('./routes/orders');
const adminRouter = require('./routes/admin');

const app = express();
const PORT = process.env.PORT || 3000;

// Pastikan folder upload ada
const uploadDir = path.join(__dirname, 'public', 'uploads', 'payments');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Global Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Melayani Berkas Statis Frontend (Tailwind UI, Gambar, Bukti Transfer)
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'public', 'uploads')));

// Pendaftaran Endpoint REST API
app.use('/api/auth', authRouter);
app.use('/api/geospatial', geospatialRouter);
app.use('/api/marketplace', marketplaceRouter);
app.use('/api/shipping', shippingRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/admin', adminRouter);

// Endpoint Health Check & Status Server
app.get('/api/status', (req, res) => {
  res.json({
    status: 'online',
    app: 'AIR PASTI - Marketplace & GIS Air Bersih Bangka',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

// Fallback untuk SPA Routing ke index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Penanganan Error Terpusat
app.use((err, req, res, next) => {
  if (err && (err.name === 'MulterError' || err.message?.includes('format') || err.message?.includes('diizinkan'))) {
    return res.status(400).json({
      success: false,
      message: err.message
    });
  }
  console.error('Unhandled Error:', err.message);
  res.status(500).json({
    success: false,
    message: err.message || 'Terjadi kesalahan pada server AIR PASTI.'
  });
});

// Start Server & Connect to DB
async function startServer() {
  await initDatabase();
  app.listen(PORT, () => {
    console.log(`=======================================================`);
    console.log(`🚀 AIR PASTI SERVER AKTIF`);
    console.log(`📍 URL Aplikasi: http://localhost:${PORT}`);
    console.log(`🗺️  GIS & Marketplace Air Bersih - Kepulauan Bangka`);
    console.log(`=======================================================`);
  });
}

if (require.main === module) {
  startServer();
} else {
  initDatabase();
}

module.exports = app;


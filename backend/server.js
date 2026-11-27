const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');
const fs = require('fs');

const { initDatabase } = require('./config/db');
const { router: authRouter } = require('./routes/auth');
const { router: geospatialRouter } = require('./routes/geospatial');
const marketplaceRouter = require('./routes/marketplace');
const shippingRouter = require('./routes/shipping');
const ordersRouter = require('./routes/orders');
const adminRouter = require('./routes/admin');
const appRouter = require('./routes/app');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const uploadDir = path.join(__dirname, 'uploads', 'payments');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim());
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error('Origin tidak diizinkan oleh CORS.'));
  }
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads/products', express.static(path.join(__dirname, 'uploads', 'products')));

app.use('/api/auth', authRouter);
app.use('/api/geospatial', geospatialRouter);
app.use('/api/marketplace', marketplaceRouter);
app.use('/api/shipping', shippingRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/admin', adminRouter);
app.use('/api/app', appRouter);

// Endpoint Health Check & Status Server
app.get('/api/status', (req, res) => {
  res.json({
    status: 'online',
    app: 'AIR PASTI - Marketplace & GIS Air Bersih Bangka (Shopee-Style Architecture)',
    version: '2.0.0',
    structure: {
      backend: '/backend',
      frontend: '/frontend'
    },
    roles: ['admin', 'penjual', 'pembeli'],
    timestamp: new Date().toISOString()
  });
});

app.get('/', (req, res) => res.json({ app: 'AIR PASTI API', status: 'online' }));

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
    console.log(`🚀 AIR PASTI SERVER AKTIF (Modular Backend)`);
    console.log(`📍 URL Aplikasi: http://localhost:${PORT}`);
    console.log(`📁 Frontend: http://localhost:${PORT} / http://localhost/air_pasti/`);
    console.log(`🗺️  GIS & Marketplace Air Bersih - Kepulauan Bangka`);
    console.log(`=======================================================`);
  });
}

if (require.main === module) {
  startServer().catch((error) => {
    console.error('Unable to start AIR PASTI API:', error.message);
    process.exitCode = 1;
  });
}

module.exports = app;

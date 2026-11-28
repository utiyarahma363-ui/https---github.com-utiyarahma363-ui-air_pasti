const http = require('http');
const bcrypt = require('bcryptjs');
const app = require('../server');
const { initDatabase, closeDatabase, query } = require('../config/db');

async function runTests() {
  await initDatabase();
  const server = app.listen(3001, async () => {
    console.log('🧪 Test server running on port 3001...\n');

    const request = (path, method = 'GET', body = null, headers = {}) => {
      return new Promise((resolve, reject) => {
        const req = http.request({
          hostname: '127.0.0.1',
          port: 3001,
          path,
          method,
          headers: {
            'Content-Type': 'application/json',
            ...headers
          }
        }, (res) => {
          let data = '';
          res.on('data', chunk => data += chunk);
          res.on('end', () => {
            try {
              resolve({ status: res.statusCode, data: JSON.parse(data) });
            } catch (e) {
              resolve({ status: res.statusCode, text: data });
            }
          });
        });
        req.on('error', reject);
        if (body) req.write(JSON.stringify(body));
        req.end();
      });
    };

    const solveCaptcha = async () => {
      const res = await request('/api/auth/captcha');
      const q = res.data.question.replace(' = ?', '');
      const [n1, n2] = q.split(' + ').map(Number);
      return {
        captchaId: res.data.captchaId,
        captchaAnswer: (n1 + n2).toString(),
        humanConfirmed: true
      };
    };

    let passedTests = 0;
    let totalTests = 0;
    const cleanup = { userId: null, sellerUserId: null, reportId: null, packageId: null, orderId: null };

    const assert = (name, condition, extraInfo = '') => {
      totalTests++;
      if (condition) {
        passedTests++;
        console.log(`✅ ${name}: PASS ${extraInfo}`);
      } else {
        console.error(`❌ ${name}: FAIL ${extraInfo}`);
      }
    };

    try {
      console.log('--- 1. MODUL STATUS & SISTEM ---');
      const statusRes = await request('/api/status');
      assert('GET /api/status', statusRes.status === 200 && statusRes.data.status === 'online');

      console.log('\n--- 2. MODUL AUTENTIKASI, CAPTCHA & KEAMANAN (RBAC) ---');
      // 2.1 Get Captcha
      const captchaRes = await request('/api/auth/captcha');
      assert('GET /api/auth/captcha', captchaRes.status === 200 && !!captchaRes.data.captchaId);

      // 2.2 Validasi Captcha Salah
      const wrongCapRes = await request('/api/auth/login', 'POST', {
        identifier: 'admin@airpasti.id',
        password: 'Admin123!',
        captchaId: 'dummy-id',
        captchaAnswer: '999'
      });
      assert('POST /api/auth/login (Captcha Salah)', wrongCapRes.status === 400);

      const noHumanCaptcha = await solveCaptcha();
      const noHumanRes = await request('/api/auth/login', 'POST', {
        identifier: 'admin@airpasti.id',
        password: 'Admin123!',
        ...noHumanCaptcha,
        humanConfirmed: false
      });
      assert('POST /api/auth/login (Verifikasi manusia tidak dicentang)', noHumanRes.status === 400);

      // 2.3 Login Password Salah
      const cap1 = await solveCaptcha();
      const wrongPassRes = await request('/api/auth/login', 'POST', {
        identifier: 'admin@airpasti.id',
        password: 'PasswordKeliru!',
        ...cap1
      });
      assert('POST /api/auth/login (Password Salah)', wrongPassRes.status === 401);

      // 2.4 Login Admin Valid
      const capAdmin = await solveCaptcha();
      const adminLoginRes = await request('/api/auth/login', 'POST', {
        identifier: 'admin@airpasti.id',
        password: 'Admin123!',
        ...capAdmin
      });
      assert('POST /api/auth/login (Admin Berhasil)', adminLoginRes.status === 200 && !!adminLoginRes.data.token);
      const adminToken = adminLoginRes.data?.token;

      // 2.5 Login Pembeli Valid
      const capPembeli = await solveCaptcha();
      const pembeliLoginRes = await request('/api/auth/login', 'POST', {
        identifier: 'hery@gmail.com',
        password: 'Pembeli123!',
        ...capPembeli
      });
      assert('POST /api/auth/login (Pembeli Berhasil)', pembeliLoginRes.status === 200 && !!pembeliLoginRes.data.token);
      const pembeliToken = pembeliLoginRes.data?.token;

      // 2.6 Registrasi Pengguna Baru dengan Captcha Valid
      const capReg = await solveCaptcha();
      const testEmail = `user_${Date.now()}@test.id`;
      const testPhone = `0899${Math.floor(Math.random() * 89999999 + 10000000)}`;
      const regRes = await request('/api/auth/register', 'POST', {
        full_name: ' Tester Otomatis ',
        phone_number: ` ${testPhone} `,
        email: testEmail.toUpperCase(),
        password: 'UserBaru123!',
        role: 'pembeli',
        ...capReg
      });
      cleanup.userId = regRes.data?.user?.id_user;
      assert('POST /api/auth/register (User Baru & Bcrypt)', regRes.status === 201 && !!regRes.data.token);

      const registeredAccount = await query(
        'SELECT id_user, full_name, phone_number, email, password_hash, role, is_active FROM users WHERE id_user = ?',
        [cleanup.userId]
      );
      assert(
        'Registrasi tersimpan di MySQL dengan password bcrypt',
        registeredAccount.length === 1
          && registeredAccount[0].email === testEmail
          && registeredAccount[0].full_name === 'Tester Otomatis'
          && registeredAccount[0].phone_number === testPhone
          && registeredAccount[0].role === 'pembeli'
          && Number(registeredAccount[0].is_active) === 1
          && registeredAccount[0].password_hash !== 'UserBaru123!'
          && await bcrypt.compare('UserBaru123!', registeredAccount[0].password_hash)
      );

      const capDuplicateRegister = await solveCaptcha();
      const duplicateRegRes = await request('/api/auth/register', 'POST', {
        full_name: 'Akun Duplikat',
        phone_number: `0897${Math.floor(Math.random() * 89999999 + 10000000)}`,
        email: testEmail.toUpperCase(),
        password: 'UserBaru123!',
        role: 'pembeli',
        ...capDuplicateRegister
      });
      assert('Email terdaftar tidak dapat didaftarkan ulang', duplicateRegRes.status === 409);

      const registeredProfile = await request('/api/auth/me', 'GET', null, {
        'Authorization': `Bearer ${regRes.data.token}`
      });
      assert(
        'Token registrasi langsung dapat mengakses profil',
        registeredProfile.status === 200 && registeredProfile.data.user?.id_user === cleanup.userId
      );

      const capRegisteredEmail = await solveCaptcha();
      const registeredEmailLogin = await request('/api/auth/login', 'POST', {
        identifier: testEmail.toUpperCase(),
        password: 'UserBaru123!',
        ...capRegisteredEmail
      });
      assert(
        'Akun baru dapat login kembali menggunakan email',
        registeredEmailLogin.status === 200 && registeredEmailLogin.data.user?.id_user === cleanup.userId
      );

      const capRegisteredPhone = await solveCaptcha();
      const registeredPhoneLogin = await request('/api/auth/login', 'POST', {
        identifier: testPhone,
        password: 'UserBaru123!',
        ...capRegisteredPhone
      });
      assert(
        'Akun baru dapat login kembali menggunakan nomor telepon',
        registeredPhoneLogin.status === 200 && registeredPhoneLogin.data.user?.id_user === cleanup.userId
      );

      const sellerEmail = `mitra_${Date.now()}@test.id`;
      const sellerPhone = `0898${Math.floor(Math.random() * 89999999 + 10000000)}`;
      const capSellerRegister = await solveCaptcha();
      const sellerRegRes = await request('/api/auth/register', 'POST', {
        full_name: 'Mitra Tester Otomatis',
        phone_number: sellerPhone,
        email: sellerEmail,
        password: 'MitraBaru123!',
        role: 'penjual',
        depot_name: 'Depot Tester Otomatis',
        address: 'Alamat demo Sungailiat',
        kecamatan: 'Sungailiat',
        latitude: -1.8667,
        longitude: 106.1167,
        ...capSellerRegister
      });
      cleanup.sellerUserId = sellerRegRes.data?.user?.id_user;
      const registeredDepot = cleanup.sellerUserId
        ? await query('SELECT id_depot, status_verifikasi FROM depot_penjual WHERE id_user = ?', [cleanup.sellerUserId])
        : [];
      assert(
        'Pendaftaran penjual menyimpan akun dan depot pending ke MySQL',
        sellerRegRes.status === 201
          && !!sellerRegRes.data.token
          && registeredDepot.length === 1
          && registeredDepot[0].status_verifikasi === 'pending'
      );

      const capSellerLogin = await solveCaptcha();
      const sellerLoginAfterRegister = await request('/api/auth/login', 'POST', {
        identifier: sellerEmail,
        password: 'MitraBaru123!',
        ...capSellerLogin
      });
      assert(
        'Akun penjual baru langsung dapat login',
        sellerLoginAfterRegister.status === 200 && sellerLoginAfterRegister.data.user?.id_user === cleanup.sellerUserId
      );

      // 2.7 Proteksi RBAC: Pembeli DILARANG akses endpoint admin (403 Forbidden)
      const rbacDenied = await request('/api/admin/analytics', 'GET', null, {
        'Authorization': `Bearer ${pembeliToken}`
      });
      assert('Proteksi RBAC (Pembeli Akses Admin -> 403 Forbidden)', rbacDenied.status === 403);

      // 2.8 Proteksi RBAC: Admin DIIZINKAN akses endpoint admin (200 OK)
      const rbacAllowed = await request('/api/admin/analytics', 'GET', null, {
        'Authorization': `Bearer ${adminToken}`
      });
      assert('Proteksi RBAC (Admin Akses Admin -> 200 OK)', rbacAllowed.status === 200);

      console.log('\n--- 3. MODUL GEOSPASIAL BANGKA & GIS ---');
      // 3.1 Titik Prioritas Krisis Air
      const krisisRes = await request('/api/geospatial/titik-prioritas');
      assert('GET /api/geospatial/titik-prioritas', krisisRes.status === 200 && krisisRes.data.count > 0);

      // 3.2 Sumber Air Baku
      const sumberRes = await request('/api/geospatial/sumber-air');
      assert('GET /api/geospatial/sumber-air', sumberRes.status === 200 && (sumberRes.data.data?.length > 0 || sumberRes.data.count > 0));

      // 3.3 Pencarian Depot Terdekat (Haversine Formula)
      const depotRes = await request('/api/geospatial/depot-terdekat?lat=-1.8667&lng=106.1167');
      assert('GET /api/geospatial/depot-terdekat (Haversine)', depotRes.status === 200 && depotRes.data.count > 0);

      // 3.4 Lapor Krisis Air Mandiri oleh Warga
      const laporRes = await request('/api/geospatial/lapor-krisis', 'POST', {
        nama_pelapor: 'Warga Peduli Bangka',
        no_telepon: '081299887711',
        lokasi_nama: 'Desa Air Ruai RT 03',
        kecamatan: 'Sungailiat',
        latitude: -1.8750,
        longitude: 106.1250,
        kondisi_air: 'kering_total',
        deskripsi: 'Air sumur sudah kering total selama 2 bulan.'
      });
      cleanup.reportId = laporRes.data?.data?.id_laporan;
      assert('POST /api/geospatial/lapor-krisis', laporRes.status === 201);

      console.log('\n--- 4. MODUL MARKETPLACE & HASIL UJI LAB (pH / TDS) ---');
      // 4.1 Paket Layanan
      const paketRes = await request('/api/marketplace/packages');
      assert('GET /api/marketplace/packages', paketRes.status === 200 && paketRes.data.count > 0);

      // 4.2 Seluruh Depot Tersertifikasi
      const depotsRes = await request('/api/marketplace/depots');
      assert('GET /api/marketplace/depots', depotsRes.status === 200 && depotsRes.data.count > 0);

      // 4.3 Detail Depot & Riwayat Uji Lab Air
      const detailDepot = await request('/api/marketplace/depot/1');
      assert('GET /api/marketplace/depot/1 (Detail & Uji Lab)', detailDepot.status === 200 && !!detailDepot.data.data);

      // 4.4 Penjual Menambahkan Produk Baru dari Seller Center
      const capSeller = await solveCaptcha();
      const sellerLoginRes = await request('/api/auth/login', 'POST', {
        identifier: 'rosihan@water.id',
        password: 'Penjual123!',
        ...capSeller
      });
      const sellerToken = sellerLoginRes.data?.token;

      const addProductRes = await request('/api/marketplace/add-product', 'POST', {
        nama_layanan: 'Galon Oksigen Plus Bangka',
        harga: 12000,
        satuan: 'galon',
        jenis: 'galon',
        keterangan: 'Air isi ulang dengan ekstra oksigen murni untuk kesehatan.'
      }, { 'Authorization': `Bearer ${sellerToken}` });
      cleanup.packageId = addProductRes.data?.data?.id_paket;
      assert('POST /api/marketplace/add-product (Seller Center Tambah Produk)', addProductRes.status === 201 && addProductRes.data.data?.harga === 12000);

      console.log('\n--- 5. MODUL KURIR & KALKULASI ONGKIR ---');
      // 5.1 Kalkulasi Ongkir Presisi Jarak
      const shipRes = await request('/api/shipping/calculate', 'POST', {
        id_depot: 1,
        id_paket: 1,
        jumlah_galon: 2,
        user_lat: -1.8700000,
        user_lng: 106.1200000
      });
      assert('POST /api/shipping/calculate', shipRes.status === 200 && shipRes.data.jarak_km > 0, 
        `(${shipRes.data?.jarak_km} km | Total: Rp ${shipRes.data?.rincian_biaya?.total_bayar})`);

      console.log('\n--- 6. MODUL PEMESANAN & TRANSAKSI ---');
      // 6.1 Buat Pesanan Galon Baru
      const newOrderRes = await request('/api/orders', 'POST', {
        id_depot: 1,
        id_paket: 1,
        jumlah_galon: 2,
        tipe_galon: 'tukar_galon',
        slot_waktu: 'Pagi (08:00 - 11:00)',
        metode_bayar: 'transfer_bank',
        alamat_antar: 'Jl. Pemuda No. 10, Sungailiat',
        latitude_antar: -2.1310,
        longitude_antar: 106.1110,
        catatan: 'Taruh di teras depan'
      }, { 'Authorization': `Bearer ${pembeliToken}` });
      cleanup.orderId = newOrderRes.data?.order?.id_transaksi;
      assert('POST /api/orders (Buat Pesanan Baru)', newOrderRes.status === 201 && newOrderRes.data.order?.status_bayar === 'menunggu_bukti');

      // 6.2 Riwayat Pembelian Pembeli
      const myOrdersRes = await request('/api/orders/my-orders', 'GET', null, {
        'Authorization': `Bearer ${pembeliToken}`
      });
      assert('GET /api/orders/my-orders', myOrdersRes.status === 200 && myOrdersRes.data.count > 0);

      // 6.3 Pelacakan Titik Lokasi Pengantaran Kurir (Live Courier Tracking Shopee-Style)
      const orderId = newOrderRes.data?.order?.id_transaksi || 1;
      const trackingRes = await request(`/api/orders/${orderId}/tracking`, 'GET', null, {
        'Authorization': `Bearer ${pembeliToken}`
      });
      assert('GET /api/orders/:id/tracking (Titik Lokasi Kurir & Rute Antar)', 
        trackingRes.status === 200 && !!trackingRes.data.tracking?.kurir?.latitude);

      console.log('\n--- 7. MODUL ANALITIK & ADMIN DASHBOARD ---');
      // 7.1 Analitik Admin
      const analyticsRes = await request('/api/admin/analytics', 'GET', null, {
        'Authorization': `Bearer ${adminToken}`
      });
      assert('GET /api/admin/analytics', analyticsRes.status === 200 && typeof analyticsRes.data.analytics?.total_sales === 'number');

      // 7.2 Daftar Depot Pending
      const pendingDepotsRes = await request('/api/admin/pending-depots', 'GET', null, {
        'Authorization': `Bearer ${adminToken}`
      });
      assert('GET /api/admin/pending-depots', pendingDepotsRes.status === 200);

      // 7.3 Audit Seluruh Pesanan
      const allOrdersRes = await request('/api/admin/all-orders', 'GET', null, {
        'Authorization': `Bearer ${adminToken}`
      });
      assert('GET /api/admin/all-orders', allOrdersRes.status === 200);

      console.log(`\n=======================================================`);
      console.log(`HASIL PENGUJIAN: ${passedTests} / ${totalTests} SKENARIO LULUS`);
      console.log(`=======================================================`);
      if (passedTests !== totalTests) process.exitCode = 1;
    } catch (err) {
      console.error('❌ Test suite failed:', err);
      process.exitCode = 1;
    } finally {
      try {
        if (cleanup.orderId) await query('DELETE FROM transaksi WHERE id_transaksi = ?', [cleanup.orderId]);
        if (cleanup.packageId) await query('DELETE FROM paket_layanan WHERE id_paket = ?', [cleanup.packageId]);
        if (cleanup.reportId) await query('DELETE FROM laporan_krisis_warga WHERE id_laporan = ?', [cleanup.reportId]);
        if (cleanup.sellerUserId) await query('DELETE FROM users WHERE id_user = ?', [cleanup.sellerUserId]);
        if (cleanup.userId) await query('DELETE FROM users WHERE id_user = ?', [cleanup.userId]);
      } catch (cleanupError) {
        console.error('❌ Failed to clean API test fixtures:', cleanupError);
        process.exitCode = 1;
      }
      server.close();
      await closeDatabase();
    }
  });
}

runTests();

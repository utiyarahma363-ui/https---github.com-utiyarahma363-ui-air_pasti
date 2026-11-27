const app = require('../server');
const db = require('../config/db');

const port = 3002;
const stamp = Date.now();
const productName = `AP integration ${stamp}`;
const voucherCode = `APTEST${stamp}`;
const ids = { product: null, order: null, address: null, posOrder: null };
let buyerId;
let sellerId;

async function request(path, method = 'GET', body = null, token = null) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`http://127.0.0.1:${port}/api${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await response.json();
  if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${data.message}`);
  return data;
}

async function login(identifier, password) {
  const captcha = await request('/auth/captcha');
  const [left, right] = captcha.question.replace(' = ?', '').split(' + ').map(Number);
  return request('/auth/login', 'POST', {
    identifier,
    password,
    captchaId: captcha.captchaId,
    captchaAnswer: String(left + right),
    humanConfirmed: true
  });
}

async function run() {
  await db.initDatabase();
  const server = app.listen(port);
  try {
    const [buyer, seller, admin] = await Promise.all([
      login('hery@gmail.com', 'Pembeli123!'),
      login('rosihan@water.id', 'Penjual123!'),
      login('admin@airpasti.id', 'Admin123!')
    ]);
    buyerId = buyer.user.id_user;
    sellerId = seller.user.id_user;

    const createdProduct = await request('/app/seller/products', 'POST', {
      name: productName,
      price: 12000,
      stock: 4,
      category: 'air-minum',
      delivery_mode: 'keduanya'
    }, seller.token);
    ids.product = createdProduct.data.id_product;
    console.log('PASS seller product creation');

    const address = await request('/app/addresses', 'POST', {
      label: 'Integration test',
      recipient_name: 'Buyer Test',
      phone_number: `08${stamp}`,
      address: 'Alamat integration test',
      kecamatan: 'Pangkalpinang',
      latitude: -2.13,
      longitude: 106.11,
      is_default: false
    }, buyer.token);
    ids.address = address.id_address;
    console.log('PASS buyer saved address');

    const checkout = await request('/app/orders', 'POST', {
      id_product: ids.product,
      id_address: ids.address,
      quantity: 1,
      payment_method: 'cod',
      delivery_method: 'kurir_depot'
    }, buyer.token);
    ids.order = checkout.order.id_transaksi;
    await request(`/app/seller/orders/${ids.order}`, 'PATCH', { status_pengiriman: 'diproses' }, seller.token);
    await request(`/app/seller/orders/${ids.order}`, 'PATCH', { status_pengiriman: 'diantar' }, seller.token);
    await request(`/app/orders/${ids.order}/confirm`, 'PATCH', {}, buyer.token);
    console.log('PASS checkout, COD delivery and receipt confirmation');

    await request(`/app/orders/${ids.order}/reviews`, 'POST', { rating: 5, review: 'Integration test' }, buyer.token);
    await request(`/app/orders/${ids.order}/returns`, 'POST', {
      reason: 'Barang rusak',
      description: 'Integration test return'
    }, buyer.token);
    const returns = await request('/app/admin/returns', 'GET', null, admin.token);
    const testReturn = returns.data.find((item) => item.id_transaksi === ids.order);
    if (!testReturn) throw new Error('Admin return list did not include the new request.');
    await request(`/app/admin/returns/${testReturn.id_return}`, 'PATCH', { status: 'disetujui' }, admin.token);
    console.log('PASS review and admin return decision');

    await request(`/app/chat/${sellerId}`, 'POST', { message: 'Integration test message' }, buyer.token);
    const thread = await request(`/app/chat/${buyerId}`, 'GET', null, seller.token);
    if (!thread.data.length) throw new Error('Buyer/seller chat thread is empty.');
    console.log('PASS buyer/seller chat');

    const starts = new Date();
    const ends = new Date(starts.getTime() + 86400000);
    const sqlDate = (date) => date.toISOString().slice(0, 19).replace('T', ' ');
    await request('/app/seller/vouchers', 'POST', {
      code: voucherCode,
      discount_type: 'percent',
      discount_value: 10,
      minimum_order: 10000,
      starts_at: sqlDate(starts),
      ends_at: sqlDate(ends)
    }, seller.token);

    const pos = await request('/app/pos', 'POST', {
      id_product: ids.product,
      quantity: 1,
      payment_method: 'tunai',
      customer_name: 'POS Integration Test',
      customer_phone: `08${stamp}`
    }, seller.token);
    ids.posOrder = pos.order.id_transaksi;
    console.log('PASS voucher creation and POS stock transaction');

    const report = await request(`/app/reports?from=${new Date().toISOString().slice(0, 10)}&to=${new Date().toISOString().slice(0, 10)}`, 'GET', null, seller.token);
    if (!report.report || !Array.isArray(report.report.daily) || !Array.isArray(report.report.recent_orders)) {
      throw new Error('Seller sales report did not return the expected report shape.');
    }
    const adminReport = await request('/app/reports', 'GET', null, admin.token);
    if (!adminReport.report || !adminReport.report.summary) {
      throw new Error('Admin sales report did not return the expected summary.');
    }
    const buyerReport = await fetch(`http://127.0.0.1:${port}/api/app/reports`, {
      headers: { Authorization: `Bearer ${buyer.token}` }
    });
    if (buyerReport.status !== 403) throw new Error('Buyer unexpectedly received access to seller sales reports.');
    const invalidReport = await fetch(`http://127.0.0.1:${port}/api/app/reports?from=2026-02-01&to=not-a-date`, {
      headers: { Authorization: `Bearer ${seller.token}` }
    });
    if (invalidReport.status !== 400) throw new Error('Sales report accepted an invalid date range.');
    console.log('PASS seller and admin sales reports');
  } finally {
    try {
      const products = ids.product
        ? await db.query('SELECT id_paket FROM seller_products WHERE id_product = ?', [ids.product])
        : [];
      if (ids.order) {
        await db.query('DELETE FROM order_returns WHERE id_transaksi = ?', [ids.order]);
        await db.query('DELETE FROM product_reviews WHERE id_transaksi = ?', [ids.order]);
        await db.query('DELETE FROM voucher_redemptions WHERE id_transaksi = ?', [ids.order]);
        await db.query('DELETE FROM transaksi WHERE id_transaksi = ?', [ids.order]);
      }
      if (ids.posOrder) await db.query('DELETE FROM transaksi WHERE id_transaksi = ?', [ids.posOrder]);
      if (buyerId && sellerId) {
        await db.query('DELETE FROM chat_messages WHERE id_buyer = ? AND id_seller = ?', [buyerId, sellerId]);
      }
      if (ids.address) await db.query('DELETE FROM customer_addresses WHERE id_address = ?', [ids.address]);
      if (ids.product) await db.query('DELETE FROM seller_products WHERE id_product = ?', [ids.product]);
      if (products[0]) await db.query('DELETE FROM paket_layanan WHERE id_paket = ?', [products[0].id_paket]);
      await db.query('DELETE FROM vouchers WHERE code = ?', [voucherCode]);
      if (ids.posOrder) {
        await db.query('DELETE FROM pos_customers WHERE full_name = ? AND phone_number = ?', [
          'POS Integration Test',
          `08${stamp}`
        ]);
      }
    } finally {
      server.close();
      await db.closeDatabase();
    }
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

require('dotenv').config();
const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');

async function createAdmin() {
  const { ADMIN_NAME, ADMIN_PHONE, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_NAME || !ADMIN_PHONE || !ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12) {
    throw new Error('Set ADMIN_NAME, ADMIN_PHONE, ADMIN_EMAIL, and ADMIN_PASSWORD (minimum 12 characters).');
  }
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'air_pasti'
  });
  try {
    const hash = await bcrypt.hash(ADMIN_PASSWORD, 12);
    await connection.execute(
      `INSERT INTO users (full_name, phone_number, email, password_hash, role)
       VALUES (?, ?, ?, ?, 'admin')`,
      [ADMIN_NAME, ADMIN_PHONE, ADMIN_EMAIL, hash]
    );
    console.log(`Admin account created for ${ADMIN_EMAIL}.`);
  } finally {
    await connection.end();
  }
}

createAdmin().catch((error) => {
  console.error('Unable to create admin:', error.message);
  process.exitCode = 1;
});

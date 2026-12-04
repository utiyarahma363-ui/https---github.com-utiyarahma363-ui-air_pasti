const fs = require('fs');
const path = require('path');
const db = require('../config/db');

async function run() {
  await db.initDatabase();
  const file = path.resolve(__dirname, '..', '..', 'migrations', '003_courier_accounts.sql');
  const sql = fs.readFileSync(file, 'utf8');
  let applied = 0;
  const columns = await db.query(
    `SELECT COLUMN_NAME AS column_name FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'depot_penjual'`
  ).catch(() => []);
  const existingColumns = new Set(columns.map((row) => row.column_name));
  const depotColumns = [
    ['provinsi', 'VARCHAR(100) NULL'],
    ['kabupaten_kota', 'VARCHAR(100) NULL'],
    ['kelurahan', 'VARCHAR(100) NULL'],
    ['kode_pos', 'VARCHAR(10) NULL'],
    ['deskripsi', 'TEXT NULL'],
    ['nomor_telepon_depot', 'VARCHAR(30) NULL'],
    ['foto_profil_pemilik', 'VARCHAR(500) NULL'],
    ['foto_depot', 'VARCHAR(500) NULL'],
    ['dokumen_verifikasi', 'JSON NULL']
  ];
  for (const [name, definition] of depotColumns) {
    if (!existingColumns.has(name)) {
      await db.query(`ALTER TABLE depot_penjual ADD COLUMN ${name} ${definition}`);
      applied++;
    }
  }
  for (const block of sql.split(';')) {
    const statement = block.trim();
    if (!statement || statement.startsWith('--') || statement.includes('-- Additive migration')) continue;
    await db.query(statement);
    applied++;
  }
  console.log(`Courier migration applied: ${applied} statements`);
  await db.closeDatabase();
}

run().catch((error) => {
  console.error(error.message);
  process.exit(1);
});

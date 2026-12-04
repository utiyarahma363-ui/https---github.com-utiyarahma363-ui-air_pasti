const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const fs = require('fs');
const db = require('../config/db');

async function run() {
  await db.initDatabase();
  try {
    const migrationPath = path.resolve(__dirname, '..', '..', 'migrations', '004_admin_activity.sql');
    const statement = fs.readFileSync(migrationPath, 'utf8');
    await db.query(statement);
    console.log('Admin activity migration applied.');
  } finally {
    await db.closeDatabase();
  }
}

run().catch((error) => {
  console.error('Unable to apply admin activity migration:', error.message);
  process.exitCode = 1;
});

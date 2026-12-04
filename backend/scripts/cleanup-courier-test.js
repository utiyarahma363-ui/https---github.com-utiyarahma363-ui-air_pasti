const db = require('../config/db');

async function run() {
  await db.initDatabase();
  await db.query(
    `DELETE t FROM transaksi t
     WHERE t.alamat_antar = 'Alamat uji pengantaran'
       OR t.catatan LIKE '%Courier Test%'`
  );
  await db.query(
    "DELETE FROM customer_addresses WHERE label LIKE 'Courier test%'"
  );
  await db.query(
    "DELETE FROM courier_jobs WHERE title = 'Kurir Uji AIR PASTI'"
  );
  await db.query(
    "DELETE u FROM users u WHERE u.email LIKE 'kurir\\_%@test.id'"
  );
  await db.query(
    "DELETE u FROM users u WHERE u.email LIKE 'courier_login\\_%@test.id'"
  );
  console.log('Courier test data cleaned.');
  await db.closeDatabase();
}

run().catch((error) => {
  console.error(error.message);
  process.exit(1);
});

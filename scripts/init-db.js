// Applies schema.sql using the DB credentials from .env (needs CREATE privilege).
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const { db } = require('../config');

(async () => {
  const sql = fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8');
  const conn = await mysql.createConnection({ ...db, database: undefined, multipleStatements: true });
  await conn.query(sql);
  await conn.end();
  console.log('Database schema applied.');
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});

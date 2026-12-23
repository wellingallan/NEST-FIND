// Applies schema.sql using the DB credentials from .env (needs CREATE privilege).
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const { db } = require('../config');

(async () => {
  const sql = fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8');
  const conn = await mysql.createConnection({ ...db, database: undefined, multipleStatements: true });
  const name = `\`${db.database.replace(/`/g, '')}\``;
  // Managed services often forbid CREATE DATABASE; an existing database is fine.
  await conn.query(`CREATE DATABASE IF NOT EXISTS ${name} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`)
    .catch((e) => { if (!/ACCESS_?DENIED/.test(e.code)) throw e; });
  await conn.query(`USE ${name}`);
  await conn.query(sql.replace(/^(CREATE DATABASE[^;]*;|USE [^;]*;)/gm, ''));
  const [cols] = await conn.query("SHOW COLUMNS FROM users LIKE 'role'");
  if (!cols.length) await conn.query("ALTER TABLE users ADD COLUMN role ENUM('tenant','landlord') NOT NULL DEFAULT 'tenant'");
  await conn.end();
  console.log('Database schema applied.');
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});

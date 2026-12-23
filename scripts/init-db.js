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
  const add = async (table, column, definition) => {
    const [found] = await conn.query(`SHOW COLUMNS FROM ${table} LIKE '${column}'`);
    if (!found.length) await conn.query(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  };
  await add('users', 'role', "ENUM('tenant','landlord','admin') NOT NULL DEFAULT 'tenant'");
  await conn.query("ALTER TABLE users MODIFY role ENUM('tenant','landlord','admin') NOT NULL DEFAULT 'tenant'");
  await add('users', 'email', 'VARCHAR(120) NULL UNIQUE');
  await add('users', 'suspended', 'BOOLEAN NOT NULL DEFAULT 0');
  await add('users', 'verified', 'BOOLEAN NOT NULL DEFAULT 0');
  await add('listings', 'hidden', 'BOOLEAN NOT NULL DEFAULT 0');
  await conn.end();
  console.log('Database schema applied.');
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});

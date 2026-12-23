// Sample Nairobi listings for local development. The sample landlords get random passwords.
const crypto = require('crypto');
const bcrypt = require('bcrypt');
const pool = require('../db');

const HOMES = [
  ['mwangi.k', 'Two-bed near Yaya Centre', 'Kilimani', 65000, 2, 'Borehole water, backup generator, one parking bay.'],
  ['mwangi.k', 'Studio off Waiyaki Way', 'Westlands', 32000, 0, 'Third floor, fibre ready, five minutes to the matatu stage.'],
  ['achieng.o', 'Family maisonette', "Lang'ata", 85000, 3, 'Gated court with a small garden and DSQ.'],
  ['achieng.o', 'One-bed by TRM', 'Roysambu', 18000, 1, 'Prepaid tokens, tiled, caretaker on site.'],
  ['mutua.n', 'Bedsitter near the stage', 'South B', 11000, 0, 'Water included. Deposit one month.'],
  ['mutua.n', 'Airy two-bed', 'Kileleshwa', 70000, 2, 'Lift, balcony and CCTV.'],
];

(async () => {
  const [[{ n }]] = await pool.query('SELECT COUNT(*) n FROM listings');
  if (n) return console.log('Listings already exist; nothing added.');
  for (const [name, ...home] of HOMES) {
    const hash = await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 12);
    await pool.execute("INSERT IGNORE INTO users (username, password, role) VALUES (?, ?, 'landlord')", [name, hash]);
    const [[u]] = await pool.execute('SELECT id, role FROM users WHERE username = ?', [name]);
    if (u.role !== 'landlord') continue;
    await pool.execute('INSERT INTO listings (landlord_id, title, neighbourhood, rent, bedrooms, description) VALUES (?,?,?,?,?,?)', [u.id, ...home]);
  }
  console.log('Sample listings added.');
})().catch((e) => { console.error(e.message); process.exitCode = 1; }).finally(() => pool.end());

// Usage: npm run make-admin -- <username>   (register the account first)
const pool = require('../db');
(async () => {
  const [r] = await pool.execute("UPDATE users SET role = 'admin' WHERE username = ?", [process.argv[2] || '']);
  console.log(r.affectedRows ? 'Admin role granted.' : 'No such user.');
})().catch((e) => { console.error(e.message); process.exitCode = 1; }).finally(() => pool.end());

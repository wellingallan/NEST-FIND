// Password reset by email, and ending a user's sessions.
const crypto = require('crypto');
const bcrypt = require('bcrypt');
const pool = require('./db');

const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');
const endSessions = (userId) =>
  pool.execute("DELETE FROM sessions WHERE JSON_EXTRACT(data, '$.userId') = ?", [userId]);

async function sendMail(to, subject, text) {
  if (!process.env.RESEND_API_KEY) {
    if (process.env.NODE_ENV !== 'production') console.log(`[mail to ${to}] ${text}`);
    else console.error('RESEND_API_KEY is not set; email not sent.');
    return;
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.MAIL_FROM, to, subject, text }),
  });
  if (!res.ok) console.error('Email failed with status', res.status);
}

async function forgot(req, res) {
  const email = String(req.body?.email || '').trim();
  res.json({ message: 'If that email is on an account, a reset link is on its way.' });
  try {
    const [[user]] = await pool.execute('SELECT id FROM users WHERE email = ? AND suspended = 0', [email]);
    if (!user) return;
    const token = crypto.randomBytes(32).toString('hex');
    await pool.execute('REPLACE INTO password_resets VALUES (?, ?, NOW() + INTERVAL 30 MINUTE)', [user.id, sha(token)]);
    const base = process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:3000';
    await sendMail(email, 'Reset your NEST FIND password', `Set a new password within 30 minutes: ${base}/reset.html#${token}`);
  } catch (err) {
    console.error(err);
  }
}

async function reset(req, res, next) {
  try {
    const { token, password } = req.body || {};
    if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) {
      return res.status(400).json({ error: 'Password must be 8-72 characters.' });
    }
    const [[row]] = await pool.execute('SELECT user_id FROM password_resets WHERE token_hash = ? AND expires_at > NOW()', [sha(String(token))]);
    const [used] = row ? await pool.execute('DELETE FROM password_resets WHERE user_id = ?', [row.user_id]) : [{}];
    if (!used.affectedRows) return res.status(400).json({ error: 'This reset link is invalid or has expired.' });
    await pool.execute('UPDATE users SET password = ? WHERE id = ?', [await bcrypt.hash(password, 12), row.user_id]);
    await endSessions(row.user_id);
    res.json({ message: 'Password changed. You can now log in.' });
  } catch (err) {
    next(err);
  }
}

module.exports = { forgot, reset, endSessions };

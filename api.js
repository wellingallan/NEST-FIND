// Listings, messages and leases. Every route requires a session; roles are read from the database.
const router = require('express').Router();
const pool = require('./db');

const HOODS = ['Westlands', 'Kilimani', 'Kileleshwa', 'Lavington', 'Parklands', 'South B', 'South C', "Lang'ata", 'Kasarani', 'Roysambu', 'Embakasi', 'Rongai'];

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const fail = (status, message) => { throw new HttpError(status, message); };
const route = (fn) => (req, res, next) => fn(req, res).catch(next);
const q = async (sql, args = []) => (await pool.execute(sql, args))[0];

function int(value, min, max, name) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) fail(400, `${name} must be a whole number from ${min} to ${max}.`);
  return n;
}
function text(value, min, max, name) {
  const s = typeof value === 'string' ? value.trim() : '';
  if (s.length < min || s.length > max) fail(400, `${name} must be ${min}-${max} characters.`);
  return s;
}
function only(role) {
  return (req, res, next) =>
    req.user.role === role ? next() : res.status(403).json({ error: `Only ${role} accounts can do this.` });
}

router.use(route(async (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Unauthorized' });
  [req.user] = await q('SELECT id, username, role, created_at FROM users WHERE id = ?', [req.session.userId]);
  if (!req.user) return res.status(401).json({ error: 'Unauthorized' });
  req.next();
}));

router.get('/me', (req, res) => res.json({ ...req.user, neighbourhoods: HOODS }));

router.get('/listings', route(async (req, res) => {
  res.json(await q(`SELECT l.*, u.username AS landlord FROM listings l JOIN users u ON u.id = l.landlord_id
    ORDER BY l.id DESC`));
}));

router.post('/listings', only('landlord'), route(async (req, res) => {
  const b = req.body || {};
  if (!HOODS.includes(b.neighbourhood)) fail(400, 'Choose a neighbourhood from the list.');
  const r = await q(
    'INSERT INTO listings (landlord_id, title, neighbourhood, rent, bedrooms, description) VALUES (?,?,?,?,?,?)',
    [req.user.id, text(b.title, 3, 80, 'Title'), b.neighbourhood, int(b.rent, 1000, 2000000, 'Rent'),
      int(b.bedrooms, 0, 10, 'Bedrooms'), text(b.description ?? '', 0, 500, 'Description')]
  );
  res.status(201).json({ id: r.insertId });
}));

router.delete('/listings/:id', only('landlord'), route(async (req, res) => {
  const r = await q("DELETE FROM listings WHERE id = ? AND landlord_id = ? AND status = 'available'",
    [int(req.params.id, 1, 4e9, 'Listing'), req.user.id]);
  if (!r.affectedRows) fail(404, 'No available listing of yours with that number.');
  res.json({ message: 'Listing removed' });
}));

router.get('/messages', route(async (req, res) => {
  const me = req.user.id;
  res.json(await q(`SELECT m.*, l.title, s.username AS sender, r.username AS recipient FROM messages m
    JOIN listings l ON l.id = m.listing_id JOIN users s ON s.id = m.sender_id JOIN users r ON r.id = m.recipient_id
    WHERE m.sender_id = ? OR m.recipient_id = ? ORDER BY m.id`, [me, me]));
}));

router.post('/messages', route(async (req, res) => {
  const b = req.body || {};
  const listingId = int(b.listingId, 1, 4e9, 'Listing');
  const body = text(b.body, 1, 1000, 'Message');
  const [listing] = await q('SELECT landlord_id FROM listings WHERE id = ?', [listingId]);
  if (!listing) fail(404, 'Listing not found.');
  let to = listing.landlord_id;
  if (req.user.role === 'landlord') {
    // Landlords may only reply to someone who has written about their own listing.
    to = int(b.recipientId, 1, 4e9, 'Recipient');
    const [seen] = await q('SELECT id FROM messages WHERE listing_id = ? AND sender_id = ? AND recipient_id = ? LIMIT 1',
      [listingId, to, req.user.id]);
    if (!seen) fail(403, 'You can only reply to tenants who have written to you.');
  }
  await q('INSERT INTO messages (listing_id, sender_id, recipient_id, body) VALUES (?,?,?,?)',
    [listingId, req.user.id, to, body]);
  res.status(201).json({ message: 'Sent' });
}));

router.get('/leases', route(async (req, res) => {
  const column = req.user.role === 'landlord' ? 'l.landlord_id' : 'x.tenant_id';
  res.json(await q(`SELECT x.*, DATE_FORMAT(x.start_date, '%Y-%m-%d') AS start_date, l.title, l.neighbourhood,
    t.username AS tenant, o.username AS landlord FROM leases x JOIN listings l ON l.id = x.listing_id
    JOIN users t ON t.id = x.tenant_id JOIN users o ON o.id = l.landlord_id
    WHERE ${column} = ? ORDER BY x.id DESC`, [req.user.id]));
}));

router.post('/leases', only('tenant'), route(async (req, res) => {
  const b = req.body || {};
  const listingId = int(b.listingId, 1, 4e9, 'Listing');
  const months = int(b.months, 1, 36, 'Months');
  const signature = text(b.signature, 3, 80, 'Signature');
  const date = new Date(`${b.startDate}T00:00:00Z`);
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Nairobi' });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.startDate) || Number.isNaN(date.getTime()) ||
      date.toISOString().slice(0, 10) !== b.startDate || b.startDate < today) {
    fail(400, 'Choose a start date from today onwards.');
  }
  const [listing] = await q("SELECT rent FROM listings WHERE id = ? AND status = 'available'", [listingId]);
  if (!listing) fail(409, 'This home is no longer available.');
  const [dup] = await q("SELECT id FROM leases WHERE listing_id = ? AND tenant_id = ? AND status = 'pending'",
    [listingId, req.user.id]);
  if (dup) fail(409, 'You already have a lease waiting on this home.');
  const r = await q('INSERT INTO leases (listing_id, tenant_id, start_date, months, rent, tenant_signature) VALUES (?,?,?,?,?,?)',
    [listingId, req.user.id, b.startDate, months, listing.rent, signature]);
  res.status(201).json({ id: r.insertId });
}));

router.post('/leases/:id/decision', only('landlord'), route(async (req, res) => {
  const id = int(req.params.id, 1, 4e9, 'Lease');
  const accept = req.body?.accept === true;
  const signature = accept ? text(req.body.signature, 3, 80, 'Signature') : null;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[lease]] = await conn.execute(`SELECT x.status, x.listing_id, l.status AS home FROM leases x
      JOIN listings l ON l.id = x.listing_id WHERE x.id = ? AND l.landlord_id = ? FOR UPDATE`, [id, req.user.id]);
    if (!lease) fail(404, 'Lease not found.');
    if (lease.status !== 'pending' || (accept && lease.home !== 'available')) fail(409, 'This lease is already settled.');
    await conn.execute('UPDATE leases SET status = ?, landlord_signature = ? WHERE id = ?',
      [accept ? 'active' : 'declined', signature, id]);
    if (accept) {
      await conn.execute("UPDATE listings SET status = 'let' WHERE id = ?", [lease.listing_id]);
      await conn.execute("UPDATE leases SET status = 'declined' WHERE listing_id = ? AND status = 'pending'", [lease.listing_id]);
    }
    await conn.commit();
    res.json({ status: accept ? 'active' : 'declined' });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}));

router.use((err, req, res, next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  next(err);
});

module.exports = router;

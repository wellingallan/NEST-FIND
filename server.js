const path = require('path');
const crypto = require('crypto');
const express = require('express');
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);
const bcrypt = require('bcrypt');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const config = require('./config');
const pool = require('./db');

const app = express();
const PUBLIC_DIR = path.join(__dirname, 'public');

const USERNAME_RE = /^[A-Za-z0-9_.-]{3,30}$/;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 72; // bcrypt ignores bytes beyond 72
const DATA_MAX = 2000;
const BCRYPT_ROUNDS = 12;
// Used to equalise response time when a username does not exist.
const DUMMY_HASH = bcrypt.hashSync(crypto.randomBytes(16).toString('hex'), BCRYPT_ROUNDS);

if (config.trustProxy) app.set('trust proxy', config.trustProxy);
app.disable('x-powered-by');
app.use(helmet());
const smallJson = express.json({ limit: '10kb' });
const photoJson = express.json({ limit: '600kb' });
app.use((req, res, next) => (/^\/api\/listings\/\d+\/photo$/i.test(req.path) ? photoJson : smallJson)(req, res, next));

const sessionStore = new MySQLStore({}, pool);

app.use(
  session({
    name: 'user_sid',
    secret: config.sessionSecret,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 1000 * 60 * 60, // 1 hour
      httpOnly: true,
      sameSite: 'lax',
      secure: config.cookieSecure,
    },
  })
);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.AUTH_LIMIT) || 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many attempts. Try again in 15 minutes.' },
});

function isAuthenticated(req, res, next) {
  if (req.session.userId) return next();
  res.status(401).json({ error: 'Unauthorized' });
}

// Protected page: redirect to login instead of returning raw JSON.
app.get(['/submit.html', '/app.html'], (req, res) => {
  if (!req.session.userId) return res.redirect('/login.html');
  res.sendFile(path.join(PUBLIC_DIR, req.path.toLowerCase().includes('app') ? 'app.html' : 'submit.html'));
});

// Only the public/ folder is served; server code is never exposed.
app.use(express.static(PUBLIC_DIR));

const account = require('./account');
app.post('/forgot', authLimiter, account.forgot);
app.post('/reset', authLimiter, account.reset);

app.post('/register', authLimiter, async (req, res) => {
  const { username, password, role = 'tenant' } = req.body || {};
  if (typeof username !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'Username and password required' });
  }
  if (!USERNAME_RE.test(username)) {
    return res.status(400).json({
      error: 'Username must be 3-30 characters: letters, numbers, dot, dash or underscore.',
    });
  }
  if (password.length < PASSWORD_MIN || Buffer.byteLength(password) > PASSWORD_MAX) {
    return res.status(400).json({
      error: `Password must be ${PASSWORD_MIN}-${PASSWORD_MAX} characters.`,
    });
  }
  if (role !== 'tenant' && role !== 'landlord') {
    return res.status(400).json({ error: 'Role must be tenant or landlord' });
  }
  try {
    const hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    await pool.execute('INSERT INTO users (username, password, role) VALUES (?, ?, ?)', [username, hash, role]);
    res.status(201).json({ message: 'User registered successfully' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Username already exists' });
    }
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/login', authLimiter, async (req, res) => {
  const { username, password } = req.body || {};
  if (typeof username !== 'string' || typeof password !== 'string' || !username || !password) {
    return res.status(400).json({ error: 'Username and password required' });
  }
  try {
    const [rows] = await pool.execute('SELECT id, password, suspended FROM users WHERE username = ?', [username]);
    const user = rows[0];
    const match = await bcrypt.compare(password, user ? user.password : DUMMY_HASH);
    if (!user || !match || user.suspended) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }
    // New session ID on login prevents session fixation.
    req.session.regenerate((err) => {
      if (err) {
        console.error(err);
        return res.status(500).json({ error: 'Server error' });
      }
      req.session.userId = user.id;
      req.session.save((saveErr) => {
        if (saveErr) {
          console.error(saveErr);
          return res.status(500).json({ error: 'Server error' });
        }
        res.json({ message: 'Login successful' });
      });
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/submit', isAuthenticated, async (req, res) => {
  const { data } = req.body || {};
  if (typeof data !== 'string' || !data.trim()) {
    return res.status(400).json({ error: 'Data is required' });
  }
  if (data.length > DATA_MAX) {
    return res.status(400).json({ error: `Data must be at most ${DATA_MAX} characters.` });
  }
  try {
    await pool.execute('INSERT INTO submissions (user_id, data) VALUES (?, ?)', [
      req.session.userId,
      data.trim(),
    ]);
    res.json({ message: 'Data submitted successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) return res.status(500).json({ error: 'Logout failed' });
    res.clearCookie('user_sid');
    res.json({ message: 'Logged out successfully' });
  });
});

app.use('/api', require('./api'));

app.get('/healthz', (req, res) => res.json({ status: 'ok' }));

// Malformed JSON and other errors: never leak stack traces.
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed' || err.type === 'entity.too.large') {
    return res.status(400).json({ error: 'Invalid request body' });
  }
  console.error(err);
  res.status(500).json({ error: 'Server error' });
});

if (require.main === module) {
  const server = app.listen(config.port, () => {
    console.log(`Server running on http://localhost:${config.port}`);
  });
  const shutdown = () => {
    server.close(async () => {
      await sessionStore.close();
      await pool.end();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

module.exports = app;

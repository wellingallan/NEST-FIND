require('dotenv').config();

const isProd = process.env.NODE_ENV === 'production';

function required(name) {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required environment variable: ${name}`);
  return v;
}

const config = {
  isProd,
  port: Number(process.env.PORT) || 3000,
  trustProxy: Number(process.env.TRUST_PROXY) || 0,
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  sessionSecret: required('SESSION_SECRET'),
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: required('DB_USER'),
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'user_auth_db',
  },
};

if (isProd && !config.cookieSecure) {
  throw new Error('COOKIE_SECURE must be true in production (serve over HTTPS).');
}
if (config.sessionSecret.length < 32) {
  throw new Error('SESSION_SECRET must be at least 32 characters.');
}

module.exports = config;

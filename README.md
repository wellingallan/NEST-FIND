# NEST FIND

Authentication backend and starter frontend for NEST FIND: registration, login and data submission, built with Node.js, Express and MySQL.

## Features
- Registration and login with bcrypt-hashed passwords (12 rounds)
- Server-side sessions stored in MySQL (HttpOnly, SameSite=Lax cookies)
- Protected `/submit` endpoint and `submit.html` page
- Server-side validation, rate limiting on auth routes, security headers (Helmet)

## Project structure
```
public/        Static frontend (the only folder served to the browser)
server.js      Express app and routes
config.js      Environment configuration and startup checks
db.js          MySQL connection pool
schema.sql     Database schema
scripts/       init-db.js (applies schema.sql)
.env.example   Environment template
```

## Setup
Requires Node.js 18+ and MySQL 8+ (or MariaDB 10.5+).

```bash
git clone https://github.com/wellingallan/WEB-APPLICATION.git
cd WEB-APPLICATION   # rename the folder to NEST-FIND if you rename the repo
npm install
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
```

Edit `.env`: set `DB_USER`, `DB_PASSWORD` and a long random `SESSION_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Create the database (the DB user needs CREATE privilege for this step):

```bash
npm run db:init
```

Start the app:

```bash
npm start            # http://localhost:3000
```

## API
| Method | Route | Auth | Body | Success |
|---|---|---|---|---|
| POST | `/register` | no | `{username, password}` | 201 |
| POST | `/login` | no | `{username, password}` | 200 + session cookie |
| POST | `/submit` | yes | `{data}` | 200 |
| POST | `/logout` | no | none | 200 |
| GET | `/healthz` | no | none | 200 |

Rules: username 3-30 chars (`A-Z a-z 0-9 _ . -`), password 8-72 chars, data up to 2000 chars.
Auth routes are limited to 10 requests per 15 minutes per IP.

## Production checklist
- Serve over HTTPS and set `NODE_ENV=production` and `COOKIE_SECURE=true`
- Set `TRUST_PROXY=1` when behind a reverse proxy
- Use a least-privilege MySQL user (see comments in `schema.sql`)
- Never commit `.env`

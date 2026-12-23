# NEST FIND

Tenant-landlord rental platform for Nairobi: browse, map, messages and leases, built with Node.js, Express and MySQL.

## Features
- Registration and login with bcrypt-hashed passwords (12 rounds)
- Server-side sessions stored in MySQL (HttpOnly, SameSite=Lax cookies)
- Protected `/submit` endpoint and `submit.html` page
- Server-side validation, rate limiting on auth routes, security headers (Helmet)

## Project structure
```
public/        Static frontend (the only folder served to the browser)
server.js      Express app and auth routes
api.js         Listings, messages and leases
test/          e2e.js (run `npm test` with the server running)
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
npm run db:seed   # optional sample Nairobi listings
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
| GET | `/api/me` | yes | none | 200 |
| GET | `/api/listings` | yes | none | 200 |
| POST | `/api/listings` | landlord | `{title, neighbourhood, rent, bedrooms, description}` | 201 |
| DELETE | `/api/listings/:id` | owner | none | 200 |
| GET, POST | `/api/messages` | yes | `{listingId, body, recipientId}` (recipient: landlords only) | 200, 201 |
| GET | `/api/leases` | yes | none | 200 |
| POST | `/api/leases` | tenant | `{listingId, startDate, months, signature}` | 201 |
| POST | `/api/leases/:id/decision` | owner | `{accept, signature}` | 200 |

`/register` also takes `role`: `tenant` (default) or `landlord`.

Rules: username 3-30 chars (`A-Z a-z 0-9 _ . -`), password 8-72 chars, data up to 2000 chars.
Auth routes are limited to 10 requests per 15 minutes per IP.

## Admin, password reset and photos
- Make an admin: register the account, then `npm run make-admin -- <username>`. Admins verify or suspend users and hide listings.
- Password reset needs an email saved under Profile, plus `RESEND_API_KEY` and `MAIL_FROM` in production. Set `APP_URL` if you use a custom domain.
- Landlords can add one photo per listing.
- Tests: start the server with `AUTH_LIMIT=100`, then `npm test`.

## Deploy (Render + managed MySQL)
1. Create a MySQL service (Aiven's Developer plan is about $5/month). Note its host, port, user, password, database and CA certificate.
2. In Render choose New > Blueprint and select this repo (`render.yaml`). Enter the `DB_*` values when asked.
3. The first start creates the tables. Do not run `db:seed` in production.

Render's free web service sleeps after 15 idle minutes and is meant for demos, not production.

## Production checklist
- Serve over HTTPS and set `NODE_ENV=production` and `COOKIE_SECURE=true`
- Set `TRUST_PROXY=1` when behind a reverse proxy
- Use a least-privilege MySQL user (see comments in `schema.sql`)
- Never commit `.env`

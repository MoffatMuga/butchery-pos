# Butchery POS

- `apps/api`: NestJS + PostgreSQL backend (step 1, done)
- `apps/mobile`: React Native cashier app, offline-first (step 2, see `apps/mobile/README.md`)
- `apps/web`: Next.js owner and super admin dashboard (super admin + owner dashboards, port 3001; see apps/web/README.md)

## API

Cloud backend for a weighing-scale point-of-sale system: multi-tenant (super admin, business owners, employees), stock ledger, receipts, offline-friendly sync, owner dashboard data.

Stack: NestJS, Prisma, PostgreSQL. Mobile (React Native) and web (Next.js) come next and talk to this API.

## Run it

You need Node 20+ and a PostgreSQL database (Docker below, or a free Neon/Supabase one).

```bash
docker compose up -d                 # PostgreSQL on :5432 (skip if using Neon/Supabase)
cd apps/api
cp .env.example .env                 # then set JWT_SECRET (openssl rand -hex 32)
npm install
npx prisma migrate dev --name init   # creates the tables
npm run db:seed                      # super admin + "Demo Butchery"
npm run start:dev                    # http://localhost:3000
```

In a second terminal: `npm run smoke` runs a full end-to-end check (register business, sell, sync twice, stock, dashboard, permissions). `npm test` runs the pure logic checks (pricing, phone numbers, day boundaries) and needs no database.

### Seeded logins

| Who | Phone | Password |
|---|---|---|
| Super admin | 0700000000 | admin1234 |
| Owner (Demo Butchery) | 0711111111 | owner1234 |
| Cashier (Demo Butchery) | 0722222222 | cashier1234 |

Change the super admin ones in `.env` before seeding anywhere real.

## Endpoints

All except login/health need `Authorization: Bearer <token>`.

| Method | Path | Who | What |
|---|---|---|---|
| POST | /auth/login | anyone | `{phone, password}` returns token and user |
| GET | /auth/me | any | current user |
| POST | /businesses | super admin | `{name, owner:{name,phone,password}}` registers a business and its owner |
| GET/PATCH | /businesses, /businesses/:id | super admin | list, view, rename, suspend (`status: SUSPENDED`) |
| GET/POST/PATCH | /users | owner | list staff, add or update employees (name, active, password) |
| GET | /products | owner, employee | active products (`?includeInactive=true` for owners) |
| POST/PATCH | /products | owner | add or edit product and price per kg |
| POST | /devices/register | owner, employee | `{deviceId, name}` returns a code like `D1` for receipt numbers |
| GET | /stock | owner, employee | remaining kg per product |
| POST | /stock/movements | owner | `OPENING`, `RESTOCK`, `WASTAGE`, `ADJUSTMENT` |
| POST | /stock/count | owner | stock take: `{productId, countedKg}` records the variance |
| GET | /stock/movements | owner | ledger history |
| POST | /sales | owner, employee | upload one sale (idempotent) |
| GET | /sales, /sales/:id | owner, employee | history and receipt data (employees see only their own) |
| POST | /sync/push | owner, employee | upload the offline queue, up to 100 sales |
| GET | /sync/pull?since= | owner, employee | products, prices and remaining stock for the phone |
| GET | /dashboard/summary?date= | owner | the day: start, added, sold, lost, closing kg per product, revenue, alerts |

## How it is designed

- **Stock is a ledger.** Remaining kg is the sum of `stock_movements`; nobody edits a number. A sale adds a negative `SALE` movement, so "50 kg in, 42 sold, 5 left" exposes the 3 kg missing as a `STOCK_LOSS` alert after a stock take.
- **Safe to retry.** The phone creates each sale's UUID. Uploading the same sale again is a no-op (`duplicates`), so a flaky connection can never double count.
- **Receipt numbers never clash.** Each phone registers once and gets a code (`D1`, `D2`). Receipts are `D1-000123`, numbered locally, so offline phones need no coordination.
- **The server does the maths.** It recalculates every line and the total from weight and price (decimal arithmetic, never floats) and ignores any total the phone sends. The price the phone used is stored on the sale, so later price changes don't rewrite old receipts.
- **Sales dated when they happened.** Stock movements carry the sale's time, so a phone uploading a day late still lands in the right day.
- **Tenant isolation.** The business id always comes from the login token, never from the request body. Suspending a business or deactivating an employee blocks them on their next request.
- **Overselling is allowed, then flagged.** If a phone sells stock the server doesn't know about yet (restock not recorded), the sale is kept and the dashboard shows a `NEGATIVE_STOCK` alert. A shop must never be unable to sell.

## Not built yet

M-Pesa (Daraja) and KRA eTIMS, real scale and printer drivers (the mobile app will have simulated ones first), super admin platform stats, per-business receipt header/footer settings.

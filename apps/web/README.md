# Kilo Pay POS – web dashboard (Next.js)

Two kinds of people sign in here:

- **Platform admin (you):** register businesses, suspend them, reset owner passwords, see sales per day for any business (Statistics).
- **Business owner:** today's stock left, sales per day graph, sales, stock in/out, products, cashiers.

Cashiers do **not** use the web – they use the mobile app.

## Run it

1. Make sure the API is running (apps/api) – **restart it**, it has a new `stats` module.
2. In this folder:
   ```bash
   npm install
   cp .env.example .env.local     # API_URL=http://localhost:3000
   npm run dev                    # http://localhost:3001
   ```
3. Open http://localhost:3001 and sign in:
   - Platform admin: `0700000000` / `admin1234`
   - Demo owner: `0711111111` / `owner1234`

## Production
`npm run build && npm start`, and set `API_URL` to your hosted API address. Set `BUSINESS_TZ_OFFSET_MINUTES` (180 = Kenya) the same on the API and here.

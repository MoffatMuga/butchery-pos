# Putting the system online

Three parts: **database** (Neon, already done), **API** (Render), **web dashboard** (Vercel). The phone app just needs the API address.

## 0. Before you start
- Rotate the demo super admin password (it is `admin1234` in the README):
  `cd apps/api && node --env-file=.env scripts/set-password.mjs 0700000000 "your-long-new-password"`
- Make sure `apps/api/prisma/migrations/` exists and is committed. It is created by `npx prisma migrate dev`.
- Never commit `.env` files (the `.gitignore` already blocks them).

## 1. Put the code on GitHub
```bash
cd ~/code/butchery
git init            # skip if already a git repo
git add .
git commit -m "Butchery POS"
# create an empty PRIVATE repo on github.com, then:
git remote add origin https://github.com/<you>/butchery.git
git branch -M main
git push -u origin main
```

## 2. API on Render
1. render.com → New → **Blueprint** → connect the GitHub repo. Render reads `render.yaml`.
2. When asked, paste `DATABASE_URL` (your Neon string; use the **direct** connection, not the "pooled" one, and keep `?sslmode=require`).
3. Deploy. First build takes a few minutes. When it is live, open `https://<name>.onrender.com/health`; you should see `{"ok":true,...}`.
4. The free plan sleeps after 15 minutes without use, so the first request after a quiet period takes about a minute. Phones keep selling offline meanwhile and sync when it wakes. Switch the plan to Starter ($7/month) before real shops depend on it.

## 3. Web dashboard on Vercel
1. vercel.com → Add New Project → import the same repo.
2. **Root Directory:** `apps/web`. Framework: Next.js (auto-detected).
3. Environment variables: `API_URL` = your Render address (no trailing slash), `BUSINESS_TZ_OFFSET_MINUTES` = `180`.
4. Deploy, then sign in at the Vercel address as the super admin.

## 4. The phone app
On the login screen open **Server settings** and enter the Render address (`https://<name>.onrender.com`). Nothing else changes.

## 5. Real M-Pesa later
In Render set `MPESA_MODE=live` and `PUBLIC_API_URL` to your Render address. Owners then enter their own till/paybill details under **M-Pesa** on the web dashboard. Test with a Safaricom Sandbox account first.

## Updating later
Push to GitHub. Render and Vercel redeploy by themselves, and Render applies new database migrations on start.

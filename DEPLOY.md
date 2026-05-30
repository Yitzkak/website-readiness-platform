# Website Readiness Platform — Deployment Guide

Two parts: **Worker** (backend with Playwright) and **Frontend** (Vercel).

```
┌──────────────┐     ┌──────────────┐     ┌─────────────┐
│  Vercel      │     │  Fly.io      │     │  Supabase   │
│  (Frontend)  │────▶│  (Worker)    │────▶│  (Postgres) │
│              │     │              │     │             │
│  dashboard   │     │  crawl +     │     │  crawl      │
│  lookup      │     │  audit       │     │  results    │
└──────────────┘     └──────────────┘     └─────────────┘
```

**Why not all on Vercel:** Playwright needs a full browser (~300MB) and crawls can take 30-90s — both exceed Vercel's serverless limits (60s timeout, 50MB max).

---

## 1. Database — Supabase (Free)

1. Go to [supabase.com](https://supabase.com) → New project
2. Copy the connection string from Project Settings → Database:
   ```
   postgresql://postgres:[YOUR-PASSWORD]@db.[PROJECT-REF].supabase.co:5432/postgres
   ```
3. Set this as your `DATABASE_URL` environment variable

## 2. Worker — Fly.io or Railway

### Option A: Fly.io

```bash
# Install flyctl
winget install flyctl

# Login
fly auth login

# Launch
cd worker
fly launch --name warp-worker
```

Answer the prompts. Fly will auto-detect the Dockerfile.

Set the database URL:
```bash
fly secrets set DATABASE_URL="postgresql://..."
```

Deploy:
```bash
fly deploy
```

Check:
```bash
fly open
```

### Option B: Railway (Simpler)

1. Go to [railway.app](https://railway.app)
2. New Project → Deploy from GitHub → select `worker/` folder
3. Add environment variable: `DATABASE_URL`
4. Railway auto-deploys on push

---

## 3. Frontend — Vercel (Free)

### Pre-deploy: Update the proxy URL

Before deploying, edit `frontend/vercel.json` to point to your worker:

```json
{
  "rewrites": [
    { "source": "/api/(.*)", "destination": "https://warp-worker.fly.dev/api/$1" }
  ]
}
```

Replace `warp-worker.fly.dev` with your actual worker URL.

### Deploy

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
cd frontend
vercel --prod
```

That's it. Your site is live.

---

## 4. Verifying It Works

1. Open your Vercel URL
2. Enter a website → click "Run Audit"
3. The frontend calls your worker via the proxy → worker crawls the site → stores results in Supabase → returns audit
4. Copy the Crawl ID → paste in the lookup box → it retrieves past results

---

## Cost Breakdown

| Service | Plan | Monthly Cost |
|---------|------|-------------|
| Vercel | Free (Hobby) | $0 |
| Fly.io | Free (3 shared VMs) | $0 |
| Supabase | Free (500MB DB) | $0 |
| Domain (optional) | Any registrar | $0-12/yr |
| **Total** | | **$0/mo** |

---

## Local Dev Quick Start

```bash
# Worker (uses sql.js locally, no DB needed)
cd worker
npm install
npm run dev

# Frontend (separate terminal)
cd frontend
# Serve with any static server, or open index.html directly
npx serve public
```

Open `http://localhost:3117` for the worker API, or the `serve` URL for the frontend.

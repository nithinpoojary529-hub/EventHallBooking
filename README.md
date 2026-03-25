# 🏛️ EventHall — Vercel + Neon Deployment Guide

## Stack
- **Frontend + API**: Vercel (serverless functions)
- **Database**: Neon (serverless PostgreSQL) — FREE tier, no credit card needed

---

## 📁 File Structure

```
eventhall-vercel/
├── vercel.json              ← Vercel routing (do not delete)
├── package.json             ← Uses @neondatabase/serverless
├── .env.example             ← Shows which env vars to set
│
├── api/
│   ├── _db.js               ← Neon client (shared)
│   ├── _helpers.js          ← CORS + cancellation policy
│   ├── register.js          ← POST /api/register
│   ├── login.js             ← POST /api/login
│   ├── bookings.js          ← GET + POST /api/bookings
│   ├── check-availability.js← POST /api/check-availability
│   ├── cancel-booking.js    ← POST /api/cancel-booking
│   ├── messages.js          ← GET + PUT /api/messages
│   └── admin.js             ← ALL /api/admin/* routes
│
├── frontend/
│   ├── index.html           ← Replace with your real customer page
│   ├── css/style.css
│   ├── js/
│   │   ├── booking.js       ← Has Vercel URL mapper built in
│   │   └── cancel_booking.js
│   ├── admin/
│   │   ├── index.html
│   │   ├── admin.css
│   │   └── admin.js         ← Has Vercel URL mapper built in
│   └── images/stages/       ← Place floral.jpg, royal.jpg etc. here
│
└── database/
    └── schema.sql           ← PostgreSQL schema — run on Neon
```

---

## 🗄️ STEP 1 — Create Free Neon Database

1. Go to **https://neon.tech** → Sign up (free, no credit card)
2. Click **New Project** → give it a name like `eventhall`
3. Choose region closest to India: **AWS ap-south-1 (Mumbai)**
4. Click **Create Project**
5. Go to **SQL Editor** tab
6. Paste the entire contents of `database/schema.sql` and click **Run**
7. Go to **Dashboard → Connection Details**
8. Copy the **Connection string** — it looks like:
   ```
   postgresql://alex:AbC123@ep-cool-name.ap-south-1.aws.neon.tech/neondb?sslmode=require
   ```
   This is your `DATABASE_URL`

---

## 🚀 STEP 2 — Deploy to Vercel

### Option A — GitHub (Recommended)

1. Push this folder to a **GitHub repo**
2. Go to **https://vercel.com** → New Project → Import your repo
3. Under **Environment Variables** add:

| Variable | Value |
|----------|-------|
| `DATABASE_URL` | paste your Neon connection string here |
| `NODE_ENV` | `production` |

4. Click **Deploy** → Live in ~60 seconds ✅

### Option B — Vercel CLI

```bash
npm install -g vercel
cd eventhall-vercel
vercel login
vercel --prod
# When asked for env vars, paste your DATABASE_URL
```

---

## 📝 Fix Your Customer index.html

Your customer-facing `index.html` needs 3 small path changes:

```html
<!-- 1. CSS -->
<link rel="stylesheet" href="/css/style.css"/>

<!-- 2. Scripts (at bottom of body) -->
<script src="/js/booking.js"></script>
<script src="/js/cancel_booking.js"></script>

<!-- 3. Any image src attributes -->
<img src="/images/stages/floral.jpg">
```

Then replace `frontend/index.html` with your real file.

---

## 🌐 Your URLs After Deployment

| Page | URL |
|------|-----|
| Customer site | `https://your-project.vercel.app/` |
| Admin panel | `https://your-project.vercel.app/admin/` |
| Admin login | `admin@eventhall.in` / `Admin@1234` |

⚠️ **Change admin password before going live!**
Edit `ADMIN_EMAIL` and `ADMIN_PASS` at the top of `frontend/admin/admin.js`.

---

## ❓ Troubleshooting

**"DATABASE_URL is not set"**
→ Add `DATABASE_URL` in Vercel Dashboard → Project → Settings → Environment Variables → Redeploy

**"relation does not exist"**
→ You forgot to run `schema.sql`. Go to Neon Console → SQL Editor → paste and run it.

**Admin panel blank**
→ Visit `/admin/` with trailing slash

**Images not loading**
→ Add your stage images to `frontend/images/stages/` before deploying

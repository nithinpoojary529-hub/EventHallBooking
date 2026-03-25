# 🏛️ EventHall — Vercel Deployment Guide

## ⚡ Quick Answer: Does Vercel support MySQL?
**Vercel itself has NO built-in database.**
You need a hosted MySQL service. Best free option: **Railway** (free MySQL + 500MB storage).

---

## 📁 New File Structure (Vercel)

```
eventhall-vercel/
├── vercel.json              ← Vercel routing config (CRITICAL — do not delete)
├── package.json             ← Root dependencies for serverless functions
├── .env.example             ← Copy this and fill in on Vercel dashboard
│
├── api/                     ← Each .js file = one serverless API function
│   ├── _db.js               ← Shared MySQL pool (private — _ prefix)
│   ├── _helpers.js          ← Shared utilities (private — _ prefix)
│   ├── register.js          ← POST /api/register
│   ├── login.js             ← POST /api/login
│   ├── bookings.js          ← GET + POST /api/bookings
│   ├── check-availability.js← POST /api/check-availability
│   ├── cancel-booking.js    ← POST /api/cancel-booking
│   ├── messages.js          ← GET + PUT /api/messages
│   └── admin.js             ← ALL /api/admin/* routes via ?action=
│
├── frontend/
│   ├── index.html           ← Main customer page (replace with your real one)
│   ├── css/
│   │   └── style.css
│   ├── js/
│   │   ├── booking.js       ← Updated with Vercel URL helper
│   │   └── cancel_booking.js
│   ├── admin/
│   │   ├── index.html       ← Admin panel
│   │   ├── admin.css
│   │   └── admin.js         ← Updated with Vercel URL mapper
│   └── images/
│       └── stages/          ← Place your stage images here
│           ├── floral.jpg
│           ├── royal.jpg
│           ├── modern.jpg
│           ├── rustic.jpg
│           ├── fairy.jpg
│           └── crystal.jpg
│
└── database/
    └── schema.sql           ← Run this on your Railway MySQL database
```

---

## 🗄️ STEP 1 — Set Up Database on Railway (Free)

1. Go to **https://railway.app** → Sign up (free)
2. Click **New Project** → **Provision MySQL**
3. Click the MySQL service → **Variables** tab
4. Note down these values:
   - `MYSQL_HOST`
   - `MYSQL_USER`
   - `MYSQL_PASSWORD`
   - `MYSQL_DATABASE`
   - `MYSQL_PORT`
5. Click **Connect** → **MySQL Client** → open the query editor
6. Paste the entire contents of `database/schema.sql` and run it
7. ✅ Database is ready

---

## 🚀 STEP 2 — Deploy to Vercel

### Option A — GitHub (Recommended)

1. Push this `eventhall-vercel/` folder to a GitHub repository
2. Go to **https://vercel.com** → Sign up → **New Project**
3. Import your GitHub repository
4. Vercel auto-detects the config from `vercel.json`
5. Click **Environment Variables** and add:

| Key | Value |
|-----|-------|
| `DB_HOST` | from Railway MYSQL_HOST |
| `DB_USER` | from Railway MYSQL_USER |
| `DB_PASSWORD` | from Railway MYSQL_PASSWORD |
| `DB_NAME` | from Railway MYSQL_DATABASE |
| `DB_PORT` | from Railway MYSQL_PORT |
| `DB_SSL` | `false` (Railway doesn't need SSL) |
| `NODE_ENV` | `production` |

6. Click **Deploy** → Done! 🎉

### Option B — Vercel CLI

```bash
npm install -g vercel
cd eventhall-vercel
vercel login
vercel --prod
# Follow the prompts; add env vars when asked
```

---

## 🔗 How API Routes Changed

Vercel can't do dynamic Express routes like `/api/admin/bookings/:id/status`.
Everything is mapped via query parameters instead:

| Old Express URL | New Vercel URL |
|-----------------|----------------|
| `GET /api/admin/stats` | `GET /api/admin?action=stats` |
| `GET /api/admin/bookings?page=1` | `GET /api/admin?action=bookings&page=1` |
| `PUT /api/admin/bookings/5/status` | `PUT /api/admin?action=update-status&bookingId=5` |
| `DELETE /api/admin/bookings/5` | `DELETE /api/admin?action=delete-booking&bookingId=5` |
| `GET /api/messages/3/unread-count` | `GET /api/messages?userId=3&type=unread-count` |
| `GET /api/messages/3` | `GET /api/messages?userId=3` |
| `PUT /api/messages/7/read` | `PUT /api/messages?id=7&action=read` |
| `GET /api/bookings/3` | `GET /api/bookings?userId=3` |

**The frontend JS files already handle all these conversions automatically.**
The `vercelUrl()` function in `booking.js` and `adminUrl()` in `admin.js`
translate the old paths at runtime — you don't need to change anything else.

---

## ✅ What to Do With Your Customer index.html

Your main `index.html` (the customer-facing booking page) needs **3 small changes**:

1. CSS link:
   ```html
   <!-- Change from: -->
   <link rel="stylesheet" href="css/style.css"/>
   <!-- Change to: -->
   <link rel="stylesheet" href="/css/style.css"/>
   ```

2. Script tags at bottom:
   ```html
   <!-- Change from: -->
   <script src="js/booking.js"></script>
   <script src="js/cancel_booking.js"></script>
   <!-- Change to: -->
   <script src="/js/booking.js"></script>
   <script src="/js/cancel_booking.js"></script>
   ```

3. Image paths (if any hardcoded):
   ```html
   <!-- Change from: -->
   src="images/stages/floral.jpg"
   <!-- Change to: -->
   src="/images/stages/floral.jpg"
   ```

Replace the placeholder `frontend/index.html` with your real file after making these changes.

---

## 🌐 Your URLs After Deployment

| Page | URL |
|------|-----|
| Customer site | `https://your-project.vercel.app/` |
| Admin panel | `https://your-project.vercel.app/admin/` |
| Admin login | Email: `admin@eventhall.in` / Pass: `Admin@1234` |

**Change admin credentials before going live!**
Update `ADMIN_EMAIL` and `ADMIN_PASS` constants at the top of `frontend/admin/admin.js`.

---

## ❓ Troubleshooting

**"Cannot connect to database"**
→ Check DB_HOST, DB_USER, DB_PASSWORD in Vercel Environment Variables
→ Make sure you ran schema.sql on Railway

**API returns 404**
→ Make sure `vercel.json` is in the ROOT of your project (not inside a subfolder)

**Admin panel shows blank**
→ Visit `/admin/` (with trailing slash) not `/admin`

**Images not showing**
→ Place stage images in `frontend/images/stages/` before deploying

**"Function timeout" errors**
→ Free Railway MySQL may sleep — first request after idle takes ~3s, normal after that

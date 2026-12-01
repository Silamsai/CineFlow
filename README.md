# 🎬 CineFlow — Movie Ticket Booking Platform

A full-stack movie ticket booking app written in TypeScript: React + Vite on **Vercel**, a Hono API on **Cloudflare Workers**, and **Neon** Postgres.

---

## 🏗️ Project Structure

```
CineFlow/
├── frontend/   # React 19 + Vite + TypeScript + Tailwind CSS  → Vercel
└── backend/    # Hono API on Cloudflare Workers (TypeScript)   → Cloudflare
    ├── src/            # Worker: routes, middleware, db layer, schema.sql
    └── scripts/        # db:migrate, db:seed, db:check (run locally with Node)
```

---

## 🚀 Local Development

### Prerequisites
- Node.js 20+
- A [Neon](https://neon.tech) Postgres database (free tier is fine)
- A Cloudflare account (only needed to deploy)

### 1. Backend (Cloudflare Worker)

```bash
cd backend
npm install
cp .env.example .env      # then fill in DATABASE_URL and JWT_SECRET
npm run db:seed           # creates tables + sample movies/theaters/shows + admin user
npm run dev               # → http://localhost:8787
```

**`backend/.env`** (read by `wrangler dev` and the `db:*` scripts):

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | ✅ | Neon connection string (Dashboard → Connect) |
| `JWT_SECRET` | ✅ | Long random string used to sign login tokens |
| `ENVIRONMENT` | | `development` locally (shows error details) |
| `FRONTEND_URL` | | Extra CORS origin(s), comma-separated |
| `TMDB_API_KEY` | ✅ | [TMDB](https://www.themoviedb.org/settings/api) v3 key: movie details, posters, cast, trailers |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | | Only for real online payments |

Load real movies: `npm run db:sync-tmdb -- --hide-demo` (pulls India's now-playing and upcoming movies from TMDB and hides the demo movies).

Other backend commands: `npm run db:migrate` (create/update tables), `npm run db:check` (list movies), `npm run typecheck`.

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env      # VITE_API_URL=http://localhost:8787/api
npm run dev               # → http://localhost:5173
```

| Variable | Description |
|---|---|
| `VITE_API_URL` | API base URL, ending in `/api` |
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth Web Client ID (for "Sign in with Google") |

---

## 🚢 Deployment

### Database → Neon
1. Create a project at [neon.tech](https://neon.tech) and copy the connection string.
2. From `backend/`, with `DATABASE_URL` in `.env`: `npm run db:seed` (first time) or `npm run db:migrate`.

### Backend → Cloudflare Workers
```bash
cd backend
npx wrangler login
npx wrangler secret put DATABASE_URL
npx wrangler secret put JWT_SECRET
npx wrangler secret put TMDB_API_KEY
# optional: npx wrangler secret put RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET
npm run deploy            # → https://cineflow-api.<your-subdomain>.workers.dev
```
Set `FRONTEND_URL` in `backend/wrangler.toml` to your Vercel domain(s). Origins matching `https://cine-flow*.vercel.app` and localhost are already allowed.

### Frontend → Vercel
- Import the repo in Vercel with **Root Directory** = `frontend` (`vercel.json` sets the build and SPA routing).
- Add the environment variables `VITE_API_URL=https://cineflow-api.<your-subdomain>.workers.dev/api` and `VITE_GOOGLE_CLIENT_ID`.

---

## 🎞️ Movie data (TMDB)

Movies come from [TMDB](https://www.themoviedb.org): India's **now playing** and **upcoming** lists with posters, backdrops, cast photos, trailers, certificates and where-to-stream data.
They refresh automatically **every 6 hours** (Cloudflare cron in `wrangler.toml`), and admins can press **Sync from TMDB** on the Movies admin page.
Showtimes, seats and bookings stay in CineFlow's own database. TMDB attribution is shown in the footer, as TMDB's terms require.

## 🔐 Admin Access

`npm run db:seed` creates an admin account: **`admin@cineflow.com` / `Admin@123`**. Sign in at `/admin/login`.
Change the password before going public.

---

## 💳 Payments

Checkout in the frontend is currently **simulated**. The API has working Razorpay endpoints (`/api/payments/initiate`, `/verify`, refunds) that are enabled once `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` are set.

---

## 📡 API Overview

| Category | Base Path |
|---|---|
| Movies | `/api/movies` |
| Theaters | `/api/theaters` |
| Shows | `/api/shows` |
| Bookings | `/api/bookings` |
| Payments | `/api/payments` |
| Users / Auth | `/api/users` |
| Admin Analytics | `/api/admin/analytics` |

Health check: `GET /health`

---

## 🎨 Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, TypeScript, Tailwind CSS 3 |
| Animations | Framer Motion, GSAP |
| State | Zustand, TanStack Query |
| Auth | Email/password + Google sign-in, JWT |
| API | Hono on Cloudflare Workers |
| Database | Neon Postgres (`@neondatabase/serverless`; `pg` for other Postgres hosts) |
| Payment | Razorpay (REST) |

---

## 🎭 Features

- Browse & search movies with genre/language/format filters
- Interactive seat map with VIP / Premium / Standard pricing and 5-minute seat holds
- QR-code e-tickets, My Bookings, favourites, watchlist
- Admin: analytics dashboard, movie & theater management, bookings, users (block/unblock)

---

## 📄 License

MIT © CineFlow 2026

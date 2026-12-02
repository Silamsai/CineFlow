// CineFlow API — Cloudflare Worker (Hono + Postgres)
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { secureHeaders } from 'hono/secure-headers';
import { rateLimit, withDb } from './middleware';
import { Db } from './db/client';
import { syncTmdbMovies } from './services/tmdbSync';
import admin from './routes/admin';
import bookings from './routes/bookings';
import movies from './routes/movies';
import payments from './routes/payments';
import shows from './routes/shows';
import theaters from './routes/theaters';
import users from './routes/users';
import { type AppEnv, type Env, HttpError } from './types';

const app = new Hono<AppEnv>();

// ── CORS: Vercel frontend(s) + local dev ─────────────────────────────────────
const DEFAULT_ORIGINS = [
  'https://cine-flow.vercel.app',
  'https://cine-flow-gold.vercel.app',
  'https://cineflow.vercel.app',
  'http://localhost:5173',
  'http://localhost:3000',
];
const VERCEL_PREVIEW = /^https:\/\/cine-?flows?[a-z0-9-]*\.vercel\.app$/;

const allowedOrigin = (origin: string, env: Env) => {
  const extra = (env.FRONTEND_URL || '').split(',').map((s) => s.trim()).filter(Boolean);
  return [...DEFAULT_ORIGINS, ...extra].includes(origin) || VERCEL_PREVIEW.test(origin) ? origin : null;
};

app.use('*', logger());
app.use('*', secureHeaders());
app.use('*', cors({
  origin: (origin, c) => allowedOrigin(origin, c.env),
  credentials: true,
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
}));

// ── Health ───────────────────────────────────────────────────────────────────
app.get('/', (c) => c.json({
  message: 'CineFlow Backend Running',
  status: 'ok',
  version: '2.0.0',
  timestamp: new Date().toISOString(),
  environment: c.env.ENVIRONMENT || 'development',
}));
app.get('/health', (c) => c.json({ status: 'ok', timestamp: new Date().toISOString(), version: '2.0.0', database: 'postgres' }));

// ── API ──────────────────────────────────────────────────────────────────────
app.use('/api/*', rateLimit(200, 15 * 60 * 1000, 'Too many requests, please try again later.'));
app.use('/api/*', withDb);
app.route('/api/movies', movies);
app.route('/api/theaters', theaters);
app.route('/api/shows', shows);
app.route('/api/bookings', bookings);
app.route('/api/payments', payments);
app.route('/api/users', users);
app.route('/api/admin/analytics', admin);

// ── Errors ───────────────────────────────────────────────────────────────────
app.notFound((c) => c.json({ success: false, message: `Route not found: ${new URL(c.req.url).pathname}` }, 404));

interface PgError extends Error { code?: string; detail?: string; column?: string }

app.onError((err: PgError, c) => {
  let status = err instanceof HttpError ? err.status : 500;
  let message = err.message || 'Internal Server Error';

  // Postgres errors (https://www.postgresql.org/docs/current/errcodes-appendix.html)
  if (err.code === '23505') {
    status = 409;
    message = `${err.detail?.match(/Key \(([^)]+)\)/)?.[1] || 'value'} already exists`;
  } else if (err.code === '23502') {
    status = 400;
    message = `${err.column} is required`;
  } else if (err.code === '23503') {
    status = 400;
    message = 'Referenced record does not exist';
  } else if (err.code && ['22P02', '22007', '22008', '22003', '23514'].includes(err.code)) {
    status = 400;
    message = `Invalid input: ${err.message}`;
  }

  console.error(`${status} - ${message} - ${c.req.method} ${new URL(c.req.url).pathname}`, status >= 500 ? err.stack : '');
  const isProd = c.env.ENVIRONMENT === 'production';
  return c.json({
    success: false,
    message: status >= 500 && isProd ? 'Internal Server Error' : message,
    ...(!isProd && { stack: err.stack }),
  }, status as 400);
});

// Cron (wrangler.toml [triggers]): refresh movies from TMDB
const scheduled: ExportedHandlerScheduledHandler<Env> = async (_event, env, ctx) => {
  const db = new Db(env.DATABASE_URL);
  ctx.waitUntil((async () => {
    try {
      const result = await syncTmdbMovies(db, env.TMDB_API_KEY ?? '');
      console.log('TMDB sync', JSON.stringify(result));
    } catch (err) {
      console.error('TMDB sync failed', err);
    } finally {
      await db.close();
    }
  })());
};

export default { fetch: app.fetch, scheduled } satisfies ExportedHandler<Env>;

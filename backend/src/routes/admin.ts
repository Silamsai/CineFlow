import { Hono } from 'hono';
import type { Db, Row } from '../db/client';
import { requireAdmin, requireAuth } from '../middleware';
import type { AppEnv, Booking } from '../types';

const admin = new Hono<AppEnv>();
admin.use(requireAuth, requireAdmin);

/** Rows keyed by movie id (`_id`) get the full movie attached as `movie` */
const attachMovies = async (db: Db, rows: Row[], dropMissing: boolean) => {
  rows.forEach((r) => { r.movie = r._id; });
  await db.populate(rows, 'movie', 'movies');
  return dropMissing ? rows.filter((r) => r.movie) : rows;
};

const movieStatsSql = (limit: number) => `
  SELECT movie_id AS "_id", COUNT(*)::int AS bookings, SUM(total_price)::float8 AS revenue,
         SUM(jsonb_array_length(seats_booked))::int AS seats
  FROM bookings
  WHERE booking_status = 'confirmed' AND movie_id IS NOT NULL
  GROUP BY movie_id ORDER BY revenue DESC LIMIT ${limit}`;

admin.get('/dashboard', async (c) => {
  const db = c.var.db;
  const [users, bookings, revenue, recentBookings, top] = await Promise.all([
    db.one<{ n: number }>('SELECT COUNT(*)::int AS n FROM users'),
    db.one<{ n: number }>("SELECT COUNT(*)::int AS n FROM bookings WHERE booking_status = 'confirmed'"),
    db.one<{ n: number }>("SELECT COALESCE(SUM(amount), 0)::float8 AS n FROM payments WHERE payment_status = 'successful'"),
    db.docs<Booking>("SELECT * FROM bookings WHERE booking_status = 'confirmed' ORDER BY created_at DESC LIMIT 10"),
    db.query(movieStatsSql(10)),
  ]);
  await Promise.all([
    db.populate(recentBookings, 'movieId', 'movies', ['title', 'posterUrl']),
    db.populate(recentBookings, 'theaterId', 'theaters', ['name', 'city']),
  ]);
  const topMovies = await attachMovies(db, top.map(({ seats: _seats, ...r }) => r), true);
  return c.json({
    success: true,
    data: { totalUsers: users.n, totalBookings: bookings.n, totalRevenue: revenue.n, recentBookings, topMovies },
  });
});

admin.get('/revenue', async (c) => {
  const days = parseInt(c.req.query('period') || '', 10) || 30;
  const data = await c.var.db.query(
    `SELECT to_char(payment_date AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS "_id",
            SUM(amount)::float8 AS revenue, COUNT(*)::int AS count
     FROM payments
     WHERE payment_status = 'successful' AND payment_date >= now() - make_interval(days => $1)
     GROUP BY 1 ORDER BY 1`,
    [days],
  );
  return c.json({ success: true, data });
});

admin.get('/users', async (c) => {
  const db = c.var.db;
  const [timeline, totals] = await Promise.all([
    db.query(
      `SELECT to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS "_id", COUNT(*)::int AS count
       FROM users GROUP BY 1 ORDER BY 1 LIMIT 30`,
    ),
    db.one<{ total: number; blocked: number }>(
      'SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE is_blocked)::int AS blocked FROM users',
    ),
  ]);
  return c.json({ success: true, data: { timeline, totalUsers: totals.total, blockedUsers: totals.blocked } });
});

admin.get('/movies', async (c) => {
  const db = c.var.db;
  return c.json({ success: true, data: await attachMovies(db, await db.query(movieStatsSql(20)), false) });
});

export default admin;

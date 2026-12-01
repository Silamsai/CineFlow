import { Hono, type Context } from 'hono';
import { type Db, isUuid, paging, publicUser } from '../db/client';
import { hashPassword, verifyPassword } from '../lib/password';
import { body, generateToken, rateLimit, requireAdmin, requireAuth } from '../middleware';
import type { AppEnv, Booking, User } from '../types';

const users = new Hono<AppEnv>();
const authLimiter = rateLimit(20, 15 * 60 * 1000, 'Too many auth attempts, please try again later.');

const findByEmail = async (db: Db, email: unknown) =>
  (await db.docs<User>('SELECT * FROM users WHERE email = lower($1)', [String(email || '')]))[0] ?? null;

const authResponse = async (c: Context<AppEnv>, user: User) =>
  c.json({ success: true, token: await generateToken(c, user._id), user: publicUser(user) });

// ---------- Auth (public) ----------
users.post('/register', authLimiter, async (c) => {
  const db = c.var.db;
  const { firstName, lastName, email, password } = await body<Record<string, string>>(c);
  if (!email || !password) return c.json({ success: false, message: 'Email and password are required' }, 400);
  if (await findByEmail(db, email)) return c.json({ success: false, message: 'User already exists' }, 400);
  const user = await db.insert<User>('users', {
    firstName, lastName, email: email.toLowerCase(), password: await hashPassword(password),
  });
  return authResponse(c, user);
});

users.post('/login', authLimiter, async (c) => {
  const { email, password } = await body<Record<string, string>>(c);
  const user = await findByEmail(c.var.db, email);
  if (!user?.password || !password || !(await verifyPassword(password, user.password))) {
    return c.json({ success: false, message: 'Invalid credentials' }, 400);
  }
  return authResponse(c, user);
});

users.post('/google', authLimiter, async (c) => {
  const db = c.var.db;
  // The frontend sends the Google profile data after decoding the Google JWT
  const { email, given_name, family_name, picture, sub } = await body<Record<string, string>>(c);
  if (!email) return c.json({ success: false, message: 'Email is required' }, 400);

  let user = await findByEmail(db, email);
  if (!user) {
    user = await db.insert<User>('users', {
      email: email.toLowerCase(), googleId: sub, firstName: given_name,
      lastName: family_name || '', profileImage: picture || '',
    });
  } else if (!user.googleId) {
    const update: Partial<User> = { googleId: sub };
    if (!user.profileImage && picture) update.profileImage = picture;
    user = (await db.updateById<User>('users', user._id, update))!;
  }
  return authResponse(c, user);
});

// ---------- Current user ----------
users.get('/me', requireAuth, (c) => c.json({ success: true, data: c.var.user }));

users.put('/me', requireAuth, async (c) => {
  const { firstName, lastName, phone, preferences, profileImage, picture, favoriteMovies, favoriteActors } =
    await body<Partial<User> & { picture?: string }>(c);
  const update: Partial<User> = { firstName, lastName, phone, favoriteMovies, favoriteActors };
  if (preferences !== undefined) update.preferences = { ...(c.var.user.preferences || {}), ...(preferences || {}) };
  const image = profileImage || picture;
  if (image !== undefined) update.profileImage = image;
  const user = await c.var.db.updateById<User>('users', c.var.user._id, update);
  return c.json({ success: true, data: user && publicUser(user) });
});

// Add/remove an id in one of the user's uuid[] columns, returning the new list
const listUpdate = (column: 'watchlist' | 'saved_theaters', op: 'add' | 'remove', param: string) =>
  async (c: Context<AppEnv>) => {
    const id = c.req.param(param);
    if (!isUuid(id)) return c.json({ success: false, message: 'Invalid id' }, 400);
    const expr = op === 'add'
      ? `CASE WHEN $1::uuid = ANY(${column}) THEN ${column} ELSE array_append(${column}, $1::uuid) END`
      : `array_remove(${column}, $1::uuid)`;
    const row = await c.var.db.one<{ list: string[] }>(
      `UPDATE users SET ${column} = ${expr}, updated_at = now() WHERE id = $2 RETURNING ${column} AS list`,
      [id, c.var.user._id],
    );
    return c.json({ success: true, data: row.list });
  };

users.post('/me/watchlist/:movieId', requireAuth, listUpdate('watchlist', 'add', 'movieId'));
users.delete('/me/watchlist/:movieId', requireAuth, listUpdate('watchlist', 'remove', 'movieId'));
users.post('/me/theaters/:theaterId', requireAuth, listUpdate('saved_theaters', 'add', 'theaterId'));
users.delete('/me/theaters/:theaterId', requireAuth, listUpdate('saved_theaters', 'remove', 'theaterId'));

// ---------- Admin ----------
const SPENT_SQL = `(SELECT COALESCE(SUM(p.amount), 0)::float8 FROM payments p
                    WHERE p.user_id = u.id AND p.payment_status = 'successful')`;

users.get('/admin/all', requireAuth, requireAdmin, async (c) => {
  const db = c.var.db;
  const { search, page, limit } = c.req.query();
  const params: unknown[] = [];
  let where = '';
  if (search) {
    params.push(`%${search}%`);
    where = 'WHERE u.email ILIKE $1 OR u.first_name ILIKE $1 OR u.last_name ILIKE $1';
  }
  const pg = paging(page, limit, 20);
  const [list, { total }] = await Promise.all([
    db.docs<User>(
      `SELECT u.*,
              (SELECT COUNT(*)::int FROM bookings b WHERE b.user_id = u.id AND b.booking_status = 'confirmed') AS booking_count,
              ${SPENT_SQL} AS total_spent
       FROM users u ${where}
       ORDER BY u.created_at DESC LIMIT ${pg.limit} OFFSET ${pg.offset}`,
      params,
    ),
    db.one<{ total: number }>(`SELECT COUNT(*)::int AS total FROM users u ${where}`, params),
  ]);
  return c.json({ success: true, data: list.map(publicUser), total });
});

users.get('/admin/:id', requireAuth, requireAdmin, async (c) => {
  const db = c.var.db;
  const found = await db.findById<User>('users', c.req.param('id'));
  if (!found) return c.json({ success: false, message: 'User not found' }, 404);
  const user = publicUser(found);
  const [recentBookings, { spent }] = await Promise.all([
    db.docs<Booking>('SELECT * FROM bookings WHERE user_id = $1 ORDER BY created_at DESC LIMIT 5', [user._id]),
    db.one<{ spent: number }>(`SELECT ${SPENT_SQL} AS spent FROM users u WHERE u.id = $1`, [user._id]),
  ]);
  await Promise.all([
    db.populate(user, 'watchlist', 'movies', ['title', 'posterUrl']),
    db.populate(user, 'savedTheaters', 'theaters', ['name', 'city']),
    db.populate(recentBookings, 'movieId', 'movies', ['title']),
  ]);
  return c.json({ success: true, data: { user, recentBookings, totalSpent: spent } });
});

const setBlocked = (isBlocked: boolean) => async (c: Context<AppEnv>) => {
  const user = await c.var.db.updateById<User>('users', c.req.param('id'), { isBlocked });
  return c.json({ success: true, message: isBlocked ? 'User blocked' : 'User unblocked', data: user && publicUser(user) });
};
users.put('/admin/:id/block', requireAuth, requireAdmin, setBlocked(true));
users.put('/admin/:id/unblock', requireAuth, requireAdmin, setBlocked(false));

users.delete('/admin/:id', requireAuth, requireAdmin, async (c) => {
  await c.var.db.deleteById('users', c.req.param('id'));
  return c.json({ success: true, message: 'User deleted' });
});

export default users;

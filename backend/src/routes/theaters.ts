import { Hono } from 'hono';
import { isUuid, normalizeScreens, paging, toDoc } from '../db/client';
import { body, requireAdmin, requireAuth } from '../middleware';
import type { AppEnv, Theater } from '../types';
import { ensureShows } from '../services/schedule';

const theaters = new Hono<AppEnv>();

theaters.get('/', async (c) => {
  const db = c.var.db;
  const { city, page, limit } = c.req.query();
  const params: unknown[] = [];
  let where = 'WHERE is_active = true';
  if (city) { params.push(`%${city}%`); where += ` AND city ILIKE $${params.length}`; }
  const pg = paging(page, limit, 12);
  const [data, { total }] = await Promise.all([
    db.docs<Theater>(`SELECT * FROM theaters ${where} ORDER BY created_at LIMIT ${pg.limit} OFFSET ${pg.offset}`, params),
    db.one<{ total: number }>(`SELECT COUNT(*)::int AS total FROM theaters ${where}`, params),
  ]);
  return c.json({ success: true, data, total });
});

// GET /api/theaters/cities: cities with cinemas, and how many movies are playing there
theaters.get('/cities', async (c) => {
  const data = await c.var.db.query(
    `SELECT t.city,
            COUNT(DISTINCT t.id)::int AS theaters,
            COUNT(DISTINCT s.movie_id) FILTER (WHERE s.show_time >= now() AND m.is_active AND NOT m.is_coming_soon)::int AS movies
     FROM theaters t
     LEFT JOIN shows s ON s.theater_id = t.id AND s.is_active
     LEFT JOIN movies m ON m.id = s.movie_id
     WHERE t.is_active
     GROUP BY t.city
     ORDER BY t.city`,
  );
  return c.json({ success: true, data });
});

theaters.get('/:id', async (c) => {
  const theater = await c.var.db.findById<Theater>('theaters', c.req.param('id'));
  if (!theater) return c.json({ success: false, message: 'Theater not found' }, 404);
  return c.json({ success: true, data: theater });
});

theaters.post('/', requireAuth, requireAdmin, async (c) => {
  const data = await body(c);
  const theater = await c.var.db.insert<Theater>('theaters', { ...data, screens: normalizeScreens(data.screens) });
  await ensureShows(c.var.db); // its city starts showing movies straight away
  return c.json({ success: true, data: theater }, 201);
});

theaters.put('/:id', requireAuth, requireAdmin, async (c) => {
  const data = await body(c);
  if (data.screens !== undefined) data.screens = normalizeScreens(data.screens);
  const theater = await c.var.db.updateById<Theater>('theaters', c.req.param('id'), data);
  if (!theater) return c.json({ success: false, message: 'Theater not found' }, 404);
  return c.json({ success: true, data: theater });
});

theaters.delete('/:id', requireAuth, requireAdmin, async (c) => {
  await c.var.db.deleteById('theaters', c.req.param('id'));
  return c.json({ success: true, message: 'Theater deleted' });
});

theaters.post('/:id/screen', requireAuth, requireAdmin, async (c) => {
  const id = c.req.param('id');
  if (!isUuid(id)) return c.json({ success: false, message: 'Theater not found' }, 404);
  const rows = await c.var.db.query(
    'UPDATE theaters SET screens = screens || $1::jsonb, updated_at = now() WHERE id = $2 RETURNING *',
    [JSON.stringify(normalizeScreens([await body(c)])), id],
  );
  if (!rows.length) return c.json({ success: false, message: 'Theater not found' }, 404);
  return c.json({ success: true, data: toDoc<Theater>(rows[0]) });
});

export default theaters;

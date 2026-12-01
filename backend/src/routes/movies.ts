import { Hono } from 'hono';
import { isUuid, paging } from '../db/client';
import { body, requireAdmin, requireAuth } from '../middleware';
import type { AppEnv, Movie, Review } from '../types';
import { syncTmdbMovies } from '../services/tmdbSync';

const movies = new Hono<AppEnv>();

// GET /api/movies
movies.get('/', async (c) => {
  const db = c.var.db;
  const { genre, language, format, rating, search, featured, trending, city, page, limit, sort = '-createdAt' } = c.req.query();
  const where = ['is_active = true'];
  const params: unknown[] = [];
  const add = (sql: string, value: unknown) => { params.push(value); where.push(sql.replaceAll('?', `$${params.length}`)); };

  if (genre) add('genre && ?::text[]', genre.split(','));
  if (language) add('language && ?::text[]', language.split(','));
  if (format) add('format && ?::text[]', format.split(','));
  if (rating) add('rating >= ?', parseFloat(rating) || 0);
  if (featured === 'true') where.push('is_featured = true');
  if (trending === 'true') where.push('is_trending = true');
  // In a city: movies with upcoming shows at its cinemas (coming-soon titles are always listed)
  if (city) add(`(is_coming_soon OR id IN (SELECT s.movie_id FROM shows s JOIN theaters t ON t.id = s.theater_id
                  WHERE t.city ILIKE ? AND t.is_active AND s.is_active AND s.show_time >= now()))`, city);
  if (search) add(`(title ILIKE ? OR description ILIKE ? OR array_to_string(genre, ' ') ILIKE ?)`, `%${search}%`);

  const pg = paging(page, limit, 12);
  const whereSql = `WHERE ${where.join(' AND ')}`;
  // sort=cityShows (with city): films with the most shows in that city first, so local hits lead
  let order = db.orderBy('movies', sort);
  const listParams = [...params];
  if (sort === 'cityShows' && city) {
    listParams.push(city);
    order = `ORDER BY (SELECT COUNT(*) FROM shows s JOIN theaters t ON t.id = s.theater_id
                       WHERE s.movie_id = movies.id AND t.city ILIKE $${listParams.length} AND s.show_time >= now()) DESC, popularity DESC`;
  }
  const [data, { total }] = await Promise.all([
    db.docs<Movie>(`SELECT * FROM movies ${whereSql} ${order} LIMIT ${pg.limit} OFFSET ${pg.offset}`, listParams),
    db.one<{ total: number }>(`SELECT COUNT(*)::int AS total FROM movies ${whereSql}`, params),
  ]);
  return c.json({ success: true, data, total, page: pg.page, pages: Math.ceil(total / pg.limit) });
});

// GET /api/movies/trending
movies.get('/trending', async (c) => {
  const data = await c.var.db.docs<Movie>('SELECT * FROM movies WHERE is_active = true AND is_trending = true ORDER BY rating DESC LIMIT 10');
  return c.json({ success: true, data });
});

// GET /api/movies/search?q=
movies.get('/search', async (c) => {
  const q = c.req.query('q');
  if (!q) return c.json({ success: true, data: [] });
  const data = await c.var.db.docs<Movie>(
    `SELECT * FROM movies
     WHERE is_active = true
       AND (title ILIKE $1 OR director ILIKE $1
            OR array_to_string(genre, ' ') ILIKE $1 OR array_to_string("cast", ' ') ILIKE $1)
     LIMIT 10`,
    [`%${q}%`],
  );
  return c.json({ success: true, data });
});

// ADMIN: POST /api/movies/admin
movies.post('/admin', requireAuth, requireAdmin, async (c) => {
  const movie = await c.var.db.insert<Movie>('movies', await body(c));
  return c.json({ success: true, data: movie }, 201);
});

// ADMIN: POST /api/movies/admin/sync-tmdb  { hideDemo?: boolean }
movies.post('/admin/sync-tmdb', requireAuth, requireAdmin, async (c) => {
  const { hideDemo } = await body<{ hideDemo?: boolean }>(c);
  const result = await syncTmdbMovies(c.var.db, c.env.TMDB_API_KEY ?? '', { hideDemo: !!hideDemo });
  return c.json({ success: true, data: result });
});

// ADMIN: PUT /api/movies/admin/:id
movies.put('/admin/:id', requireAuth, requireAdmin, async (c) => {
  const movie = await c.var.db.updateById<Movie>('movies', c.req.param('id'), await body(c));
  if (!movie) return c.json({ success: false, message: 'Movie not found' }, 404);
  return c.json({ success: true, data: movie });
});

// ADMIN: DELETE /api/movies/admin/:id
movies.delete('/admin/:id', requireAuth, requireAdmin, async (c) => {
  const movie = await c.var.db.deleteById('movies', c.req.param('id'));
  if (!movie) return c.json({ success: false, message: 'Movie not found' }, 404);
  return c.json({ success: true, message: 'Movie deleted' });
});

// GET /api/movies/:id
movies.get('/:id', async (c) => {
  const movie = await c.var.db.findById<Movie>('movies', c.req.param('id'));
  if (!movie) return c.json({ success: false, message: 'Movie not found' }, 404);
  return c.json({ success: true, data: movie });
});

// GET /api/movies/:id/reviews
movies.get('/:id/reviews', async (c) => {
  const id = c.req.param('id');
  if (!isUuid(id)) return c.json({ success: true, data: [] });
  const db = c.var.db;
  const reviews = await db.docs<Review>('SELECT * FROM reviews WHERE movie_id = $1 ORDER BY created_at DESC', [id]);
  await db.populate(reviews, 'userId', 'users', ['firstName', 'lastName', 'profileImage']);
  return c.json({ success: true, data: reviews });
});

// POST /api/movies/:id/reviews [Auth]
movies.post('/:id/reviews', requireAuth, async (c) => {
  const db = c.var.db;
  const movie = await db.findById<Movie>('movies', c.req.param('id'));
  if (!movie) return c.json({ success: false, message: 'Movie not found' }, 404);

  const { rating, reviewText } = await body<{ rating?: number; reviewText?: string }>(c);
  const existing = await db.query('SELECT 1 FROM reviews WHERE movie_id = $1 AND user_id = $2', [movie._id, c.var.user._id]);
  if (existing.length) return c.json({ success: false, message: 'You already reviewed this movie' }, 409);

  const review = await db.insert<Review>('reviews', { movieId: movie._id, userId: c.var.user._id, rating, reviewText });

  // Update the movie's average rating
  await db.query(
    `UPDATE movies m SET average_rating = s.avg, total_reviews = s.count, updated_at = now()
     FROM (SELECT ROUND(AVG(rating)::numeric, 1)::float8 AS avg, COUNT(*)::int AS count FROM reviews WHERE movie_id = $1) s
     WHERE m.id = $1`,
    [movie._id],
  );
  return c.json({ success: true, data: review }, 201);
});

export default movies;

import { Hono } from 'hono';
import { type Db, isUuid } from '../db/client';
import { body, requireAdmin, requireAuth } from '../middleware';
import type { AppEnv, BookedSeat, Movie, Show, Theater } from '../types';

const shows = new Hono<AppEnv>();

const ROWS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
const COLS = 12;
const MOVIE_FIELDS = ['title', 'posterUrl', 'duration', 'rating', 'isHouseFull'];
const THEATER_FIELDS = ['name', 'city', 'location'];

const activeHolds = (show: Show) => (show.heldSeats || []).filter((h) => new Date(h.expiresAt) > new Date());

const buildSeatStatus = async (db: Db, show: Show) => {
  const seatStatus = Array.from({ length: ROWS.length }, () => Array.from({ length: COLS }, () => 'available'));

  // Confirmed bookings -> 'booked'
  const rows = await db.query<{ seats_booked: BookedSeat[] }>(
    "SELECT seats_booked FROM bookings WHERE show_id = $1 AND booking_status = 'confirmed'",
    [show._id],
  );
  for (const booking of rows) {
    for (const seat of booking.seats_booked || []) {
      const r = ROWS.indexOf(seat.row);
      const col = seat.col - 1;
      if (r !== -1 && col >= 0 && col < COLS) seatStatus[r][col] = 'booked';
    }
  }

  // Unexpired holds -> 'held'
  for (const hold of activeHolds(show)) {
    const r = ROWS.indexOf(hold.seatNumber[0]);
    const col = parseInt(hold.seatNumber.substring(1), 10) - 1;
    if (r !== -1 && col >= 0 && col < COLS && seatStatus[r][col] === 'available') seatStatus[r][col] = 'held';
  }
  return seatStatus;
};

const countAvailable = (show: Show, seatStatus: string[][]) => {
  const taken = seatStatus.flat().filter((s) => s === 'booked' || s === 'held').length;
  return Math.max(0, show.totalSeats - taken);
};

const findShows = async (db: Db, where: string[], params: unknown[]) => {
  const list = await db.docs<Show>(`SELECT * FROM shows WHERE ${where.join(' AND ')} ORDER BY show_time`, params);
  await Promise.all([
    db.populate(list, 'movieId', 'movies', MOVIE_FIELDS),
    db.populate(list, 'theaterId', 'theaters', THEATER_FIELDS),
  ]);
  return list;
};

// Auto-generate demo shows for a movie that has none (useful for portfolio/demo)
const generateShows = async (db: Db, movieId: string) => {
  const movie = await db.findById<Movie>('movies', movieId);
  if (!movie || movie.isComingSoon) return 0;
  const theaterList = await db.docs<Theater>('SELECT * FROM theaters ORDER BY created_at LIMIT 5');
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const newShows: Partial<Show>[] = [];

  for (let i = 0; i < 4; i++) {
    const day = new Date(today);
    day.setDate(today.getDate() + i);
    for (const theater of theaterList) {
      const screen = theater.screens?.[0];
      if (!screen) continue;
      for (const hour of [10, 14, 18, 21.5]) {
        const showTime = new Date(day);
        showTime.setHours(Math.floor(hour), (hour % 1) * 60, 0, 0);
        if (showTime <= new Date()) continue;
        const endTime = new Date(showTime);
        endTime.setMinutes(showTime.getMinutes() + (movie.duration || 150));
        newShows.push({
          movieId: movie._id,
          theaterId: theater._id,
          screenId: screen._id,
          screenName: screen.name,
          showTime,
          endTime,
          format: movie.format?.[0] || '2D',
          language: movie.language?.[0] || 'Hindi',
          totalSeats: screen.totalSeats,
          availableSeats: screen.totalSeats,
          pricing: screen.pricing,
          seatStatus: Array.from({ length: screen.rows }, () => Array(screen.columns).fill('available')),
          heldSeats: [],
        });
      }
    }
  }
  await db.insertMany('shows', newShows);
  return newShows.length;
};

shows.get('/', async (c) => {
  const db = c.var.db;
  const { movieId, theaterId, date, format, language } = c.req.query();
  if ((movieId && !isUuid(movieId)) || (theaterId && !isUuid(theaterId))) return c.json({ success: true, data: [] });

  const where = ['is_active = true'];
  const params: unknown[] = [];
  const add = (sql: string, value: unknown) => { params.push(value); where.push(sql.replace('?', `$${params.length}`)); };
  if (movieId) add('movie_id = ?', movieId);
  if (theaterId) add('theater_id = ?', theaterId);
  if (format) add('format = ?', format);
  if (language) add('language = ?', language);

  if (date) {
    const start = new Date(date); start.setHours(0, 0, 0, 0);
    const end = new Date(date); end.setHours(23, 59, 59, 999);
    add('show_time >= ?', start.toISOString());
    add('show_time <= ?', end.toISOString());
  } else {
    // By default only today's and future shows
    const start = new Date(); start.setHours(0, 0, 0, 0);
    add('show_time >= ?', start.toISOString());
  }

  let data = await findShows(db, where, params);
  if (data.length === 0 && movieId && (await generateShows(db, movieId)) > 0) {
    data = await findShows(db, where, params);
  }
  return c.json({ success: true, data });
});

shows.get('/:id', async (c) => {
  const db = c.var.db;
  const show = await db.findById<Show>('shows', c.req.param('id'));
  if (!show) return c.json({ success: false, message: 'Show not found' }, 404);
  const seatStatus = await buildSeatStatus(db, show);
  const availableSeats = countAvailable(show, seatStatus);
  await Promise.all([db.populate(show, 'movieId', 'movies'), db.populate(show, 'theaterId', 'theaters')]);
  return c.json({ success: true, data: { ...show, seatStatus, availableSeats } });
});

shows.get('/:id/seats', async (c) => {
  const db = c.var.db;
  const show = await db.findById<Show>('shows', c.req.param('id'));
  if (!show) return c.json({ success: false, message: 'Show not found' }, 404);
  const seatStatus = await buildSeatStatus(db, show);
  return c.json({
    success: true,
    data: {
      seatStatus,
      heldSeats: activeHolds(show),
      pricing: show.pricing,
      totalSeats: show.totalSeats,
      availableSeats: countAvailable(show, seatStatus),
    },
  });
});

shows.post('/', requireAuth, requireAdmin, async (c) => {
  const show = await c.var.db.insert<Show>('shows', await body(c));
  return c.json({ success: true, data: show }, 201);
});

shows.put('/:id', requireAuth, requireAdmin, async (c) => {
  const show = await c.var.db.updateById<Show>('shows', c.req.param('id'), await body(c));
  if (!show) return c.json({ success: false, message: 'Show not found' }, 404);
  return c.json({ success: true, data: show });
});

shows.delete('/:id', requireAuth, requireAdmin, async (c) => {
  await c.var.db.deleteById('shows', c.req.param('id'));
  return c.json({ success: true, message: 'Show deleted' });
});

export default shows;

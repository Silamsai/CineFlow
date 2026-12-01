import { Hono } from 'hono';
import QRCode from 'qrcode';
import { type Db, paging } from '../db/client';
import { body, requireAdmin, requireAuth } from '../middleware';
import type { AppEnv, BookedSeat, Booking, PublicUser, Show } from '../types';

const bookings = new Hono<AppEnv>();

const generateBookingRef = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  return 'CF' + [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
};

/** Remove seats from a show's hold list, optionally returning them to availableSeats */
const releaseHeldSeats = (db: Db, showId: string, seatNumbers: string[], addBack = 0) => db.query(
  `UPDATE shows SET
     held_seats = COALESCE((SELECT jsonb_agg(h) FROM jsonb_array_elements(held_seats) h
                            WHERE NOT (h->>'seatNumber' = ANY($1::text[]))), '[]'::jsonb),
     available_seats = available_seats + $2,
     updated_at = now()
   WHERE id = $3`,
  [seatNumbers, addBack, showId],
);

const isOwnerOrAdmin = (booking: Booking, user: PublicUser) => String(booking.userId) === String(user._id) || user.isAdmin;

/** Mark a booking confirmed after successful payment (used by the payments route) */
export const confirmBooking = async (db: Db, bookingId: string, paymentId: string) => {
  const booking = await db.findById<Booking>('bookings', bookingId);
  if (!booking) throw new Error('Booking not found');
  const svg = await QRCode.toString(JSON.stringify({ bookingRef: booking.bookingRef, bookingId: booking._id }), { type: 'svg' });
  const updated = await db.updateById<Booking>('bookings', booking._id, {
    bookingStatus: 'confirmed',
    paymentStatus: 'completed',
    paymentId,
    qrCode: `data:image/svg+xml;base64,${btoa(svg)}`,
  });
  // Seats are now booked: drop their holds
  if (booking.showId) await releaseHeldSeats(db, booking.showId, booking.seatsBooked.map((s) => s.seatNumber));
  return updated;
};

// POST /api/bookings - create a pending booking and hold seats for 5 minutes
bookings.post('/', requireAuth, async (c) => {
  const db = c.var.db;
  const { showId, seatsBooked } = await body<{ showId?: string; seatsBooked?: BookedSeat[] }>(c);
  if (!Array.isArray(seatsBooked) || seatsBooked.length === 0) {
    return c.json({ success: false, message: 'seatsBooked must be a non-empty array' }, 400);
  }
  const show = await db.findById<Show>('shows', showId);
  if (!show) return c.json({ success: false, message: 'Show not found' }, 404);

  const subtotal = seatsBooked.reduce((sum, s) => sum + Number(s.price || 0), 0);
  const convenienceFee = Math.round(subtotal * 0.05);
  const taxes = Math.round(subtotal * 0.18);
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

  const booking = await db.insert<Booking>('bookings', {
    userId: c.var.user._id,
    showId: show._id,
    movieId: show.movieId,
    theaterId: show.theaterId,
    seatsBooked,
    subtotal,
    convenienceFee,
    taxes,
    totalPrice: subtotal + convenienceFee + taxes,
    showDate: show.showTime,
    expiresAt,
    bookingRef: generateBookingRef(),
  });

  const held = seatsBooked.map((s) => ({ seatNumber: s.seatNumber, userId: c.var.user._id, expiresAt }));
  await db.query(
    `UPDATE shows SET held_seats = held_seats || $1::jsonb, available_seats = available_seats - $2, updated_at = now()
     WHERE id = $3`,
    [JSON.stringify(held), seatsBooked.length, show._id],
  );
  return c.json({ success: true, data: booking }, 201);
});

// GET /api/bookings/user/my-bookings
bookings.get('/user/my-bookings', requireAuth, async (c) => {
  const db = c.var.db;
  const list = await db.docs<Booking>('SELECT * FROM bookings WHERE user_id = $1 ORDER BY created_at DESC', [c.var.user._id]);
  await Promise.all([
    db.populate(list, 'movieId', 'movies', ['title', 'posterUrl', 'duration']),
    db.populate(list, 'theaterId', 'theaters', ['name', 'city']),
    db.populate(list, 'showId', 'shows', ['showTime', 'format', 'language']),
  ]);
  return c.json({ success: true, data: list });
});

// ADMIN: GET /api/bookings/admin/all
bookings.get('/admin/all', requireAuth, requireAdmin, async (c) => {
  const db = c.var.db;
  const { status, page, limit } = c.req.query();
  const params: unknown[] = [];
  let where = '';
  if (status) { params.push(status); where = 'WHERE booking_status = $1'; }
  const pg = paging(page, limit, 20);
  const [list, { total }] = await Promise.all([
    db.docs<Booking>(`SELECT * FROM bookings ${where} ORDER BY created_at DESC LIMIT ${pg.limit} OFFSET ${pg.offset}`, params),
    db.one<{ total: number }>(`SELECT COUNT(*)::int AS total FROM bookings ${where}`, params),
  ]);
  await Promise.all([
    db.populate(list, 'movieId', 'movies', ['title', 'posterUrl']),
    db.populate(list, 'theaterId', 'theaters', ['name', 'city']),
    db.populate(list, 'userId', 'users', ['firstName', 'lastName', 'email']),
    db.populate(list, 'showId', 'shows', ['showTime', 'format', 'language']),
  ]);
  return c.json({ success: true, data: list, total });
});

// ADMIN: GET /api/bookings/admin/stats
bookings.get('/admin/stats', requireAuth, requireAdmin, async (c) => {
  const data = await c.var.db.query(
    `SELECT booking_status AS "_id", COUNT(*)::int AS count, COALESCE(SUM(total_price), 0)::float8 AS revenue
     FROM bookings GROUP BY booking_status`,
  );
  return c.json({ success: true, data });
});

// GET /api/bookings/:id
bookings.get('/:id', requireAuth, async (c) => {
  const db = c.var.db;
  const booking = await db.findById<Booking>('bookings', c.req.param('id'));
  if (!booking) return c.json({ success: false, message: 'Booking not found' }, 404);
  if (!isOwnerOrAdmin(booking, c.var.user)) return c.json({ success: false, message: 'Not authorized' }, 403);
  await Promise.all([
    db.populate(booking, 'movieId', 'movies'),
    db.populate(booking, 'theaterId', 'theaters'),
    db.populate(booking, 'showId', 'shows'),
  ]);
  return c.json({ success: true, data: booking });
});

// PUT /api/bookings/:id/cancel
bookings.put('/:id/cancel', requireAuth, async (c) => {
  const db = c.var.db;
  const booking = await db.findById<Booking>('bookings', c.req.param('id'));
  if (!booking) return c.json({ success: false, message: 'Booking not found' }, 404);
  if (!isOwnerOrAdmin(booking, c.var.user)) return c.json({ success: false, message: 'Not authorized' }, 403);
  if (booking.bookingStatus === 'cancelled') return c.json({ success: false, message: 'Booking already cancelled' }, 400);

  const { reason } = await body<{ reason?: string }>(c);
  const updated = await db.updateById<Booking>('bookings', booking._id, {
    bookingStatus: 'cancelled',
    cancellationDate: new Date(),
    cancellationReason: reason || 'User requested',
  });
  if (booking.showId) {
    await releaseHeldSeats(db, booking.showId, booking.seatsBooked.map((s) => s.seatNumber), booking.seatsBooked.length);
  }
  return c.json({ success: true, message: 'Booking cancelled', data: updated });
});

export default bookings;

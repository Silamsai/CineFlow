import { Hono } from 'hono';
import { paging } from '../db/client';
import { createOrder, refundPayment, verifySignature } from '../lib/razorpay';
import { body, rateLimit, requireAdmin, requireAuth } from '../middleware';
import type { AppEnv, Booking, Payment } from '../types';
import { confirmBooking } from './bookings';

const payments = new Hono<AppEnv>();
const paymentLimiter = rateLimit(10, 10 * 60 * 1000, 'Too many payment requests, please try again later.');

payments.post('/initiate', requireAuth, paymentLimiter, async (c) => {
  const db = c.var.db;
  const { bookingId } = await body<{ bookingId?: string }>(c);
  const booking = await db.findById<Booking>('bookings', bookingId);
  if (!booking) return c.json({ success: false, message: 'Booking not found' }, 404);
  if (String(booking.userId) !== String(c.var.user._id)) return c.json({ success: false, message: 'Not authorized' }, 403);

  const amountPaise = Math.round(booking.totalPrice * 100);
  const order = await createOrder(c.env, amountPaise, booking.bookingRef);
  const payment = await db.insert<Payment>('payments', {
    bookingId: booking._id, userId: c.var.user._id, amount: booking.totalPrice,
    currency: 'INR', gateway: 'razorpay', gatewayOrderId: order.id,
  });
  return c.json({ success: true, data: { orderId: order.id, amount: amountPaise, currency: 'INR', paymentId: payment._id, key: c.env.RAZORPAY_KEY_ID } });
});

payments.post('/verify', requireAuth, async (c) => {
  const db = c.var.db;
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature, bookingId, paymentId } =
    await body<Record<string, string>>(c);
  const valid = await verifySignature(c.env, razorpay_order_id, razorpay_payment_id, razorpay_signature);
  if (!valid) {
    await db.updateById('payments', paymentId, { paymentStatus: 'failed' });
    return c.json({ success: false, message: 'Payment verification failed' }, 400);
  }
  const payment = await db.updateById<Payment>('payments', paymentId, {
    gatewayPaymentId: razorpay_payment_id, gatewaySignature: razorpay_signature,
    paymentStatus: 'successful', paymentDate: new Date(),
  });
  if (!payment) return c.json({ success: false, message: 'Payment not found' }, 404);
  const booking = await confirmBooking(db, bookingId, payment._id);
  return c.json({ success: true, message: 'Payment verified', data: { booking, payment } });
});

payments.post('/webhook', async (c) => {
  const { event } = await body<{ event?: string }>(c);
  console.log(`Webhook event: ${event}`);
  return c.json({ success: true });
});

payments.get('/admin/all', requireAuth, requireAdmin, async (c) => {
  const db = c.var.db;
  const { status, page, limit } = c.req.query();
  const params: unknown[] = [];
  let where = '';
  if (status) { params.push(status); where = 'WHERE payment_status = $1'; }
  const pg = paging(page, limit, 20);
  const [list, { total }] = await Promise.all([
    db.docs<Payment>(`SELECT * FROM payments ${where} ORDER BY created_at DESC LIMIT ${pg.limit} OFFSET ${pg.offset}`, params),
    db.one<{ total: number }>(`SELECT COUNT(*)::int AS total FROM payments ${where}`, params),
  ]);
  await Promise.all([
    db.populate(list, 'bookingId', 'bookings', ['bookingRef', 'totalPrice']),
    db.populate(list, 'userId', 'users', ['firstName', 'lastName', 'email']),
  ]);
  return c.json({ success: true, data: list, total });
});

payments.get('/admin/stats', requireAuth, requireAdmin, async (c) => {
  const db = c.var.db;
  const [timeline, summary] = await Promise.all([
    db.query(
      `SELECT to_char(payment_date AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS "_id",
              SUM(amount)::float8 AS revenue, COUNT(*)::int AS count
       FROM payments WHERE payment_status = 'successful'
       GROUP BY 1 ORDER BY 1 LIMIT 30`,
    ),
    db.one<{ totalRevenue: number; count: number }>(
      `SELECT SUM(amount)::float8 AS "totalRevenue", COUNT(*)::int AS count
       FROM payments WHERE payment_status = 'successful'`,
    ),
  ]);
  return c.json({ success: true, data: { timeline, summary: summary.count > 0 ? { _id: null, ...summary } : {} } });
});

payments.post('/admin/:id/refund', requireAuth, requireAdmin, async (c) => {
  const db = c.var.db;
  const { amount, reason } = await body<{ amount?: number; reason?: string }>(c);
  const payment = await db.findById<Payment>('payments', c.req.param('id'));
  if (!payment) return c.json({ success: false, message: 'Payment not found' }, 404);
  if (!payment.gatewayPaymentId) return c.json({ success: false, message: 'Payment has no gateway payment id' }, 400);
  const refund = await refundPayment(c.env, payment.gatewayPaymentId, Math.round(Number(amount) * 100));
  await db.updateById('payments', payment._id, { refundId: refund.id, refundStatus: 'pending', refundAmount: amount, refundReason: reason });
  return c.json({ success: true, message: 'Refund initiated', data: refund });
});

export default payments;

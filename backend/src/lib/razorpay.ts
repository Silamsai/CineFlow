// Minimal Razorpay REST client using fetch (the Node SDK does not run on Workers).
import { HttpError, type Env } from '../types';

const API = 'https://api.razorpay.com/v1';

const keys = (env: Env) => {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
    throw new HttpError(503, 'Online payments are not configured');
  }
  return { id: env.RAZORPAY_KEY_ID, secret: env.RAZORPAY_KEY_SECRET };
};

const call = async <T>(env: Env, path: string, body: unknown): Promise<T> => {
  const { id, secret } = keys(env);
  const res = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Basic ${btoa(`${id}:${secret}`)}` },
    body: JSON.stringify(body),
  });
  const data = (await res.json()) as T & { error?: { description?: string } };
  if (!res.ok) throw new HttpError(502, `Razorpay: ${data.error?.description || res.statusText}`);
  return data;
};

export const createOrder = (env: Env, amountPaise: number, receipt: string) =>
  call<{ id: string }>(env, '/orders', { amount: amountPaise, currency: 'INR', receipt });

export const refundPayment = (env: Env, paymentId: string, amountPaise: number) =>
  call<{ id: string }>(env, `/payments/${paymentId}/refund`, { amount: amountPaise });

/** HMAC-SHA256(order_id|payment_id, secret) === signature */
export const verifySignature = async (env: Env, orderId: string, paymentId: string, signature: string) => {
  const { secret } = keys(env);
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(`${orderId}|${paymentId}`)));
  const hex = [...mac].map((b) => b.toString(16).padStart(2, '0')).join('');
  return hex === signature;
};

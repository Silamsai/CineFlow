import type { Context, MiddlewareHandler } from 'hono';
import { sign, verify } from 'hono/jwt';
import { Db, publicUser } from './db/client';
import { HttpError, type AppEnv, type User } from './types';

/** One database handle per request, closed after the response is sent */
export const withDb: MiddlewareHandler<AppEnv> = async (c, next) => {
  const db = new Db(c.env.DATABASE_URL);
  c.set('db', db);
  try {
    await next();
  } finally {
    c.executionCtx.waitUntil(db.close());
  }
};

const secret = (c: Context<AppEnv>) => {
  if (!c.env.JWT_SECRET) throw new HttpError(500, 'JWT_SECRET is not configured');
  return c.env.JWT_SECRET;
};

export const generateToken = (c: Context<AppEnv>, userId: string) =>
  sign({ userId, exp: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60 }, secret(c));

export const requireAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
  const header = c.req.header('Authorization');
  if (!header?.startsWith('Bearer ')) return c.json({ success: false, message: 'No token provided' }, 401);

  let userId: unknown;
  try {
    ({ userId } = await verify(header.slice(7), secret(c), 'HS256'));
  } catch {
    return c.json({ success: false, message: 'Authentication failed' }, 401);
  }

  const user = await c.var.db.findById<User>('users', userId);
  if (!user) return c.json({ success: false, message: 'User not found' }, 401);
  if (user.isBlocked) return c.json({ success: false, message: 'Account has been blocked' }, 403);

  c.set('user', publicUser(user));
  await next();
};

export const requireAdmin: MiddlewareHandler<AppEnv> = async (c, next) => {
  const user = c.get('user');
  if (!user) return c.json({ success: false, message: 'Not authenticated' }, 401);
  if (!user.isAdmin) {
    console.warn(`Unauthorized admin access attempt by ${user.email}`);
    return c.json({ success: false, message: 'Admin access required' }, 403);
  }
  await next();
};

/**
 * Simple fixed-window rate limiter. State lives in the Worker isolate's memory,
 * so it is per-location and best-effort; use Cloudflare's Rate Limiting rules
 * for strict, global limits.
 */
export const rateLimit = (max: number, windowMs: number, message: string): MiddlewareHandler<AppEnv> => {
  const hits = new Map<string, { count: number; reset: number }>();
  return async (c, next) => {
    const ip = c.req.header('CF-Connecting-IP') || c.req.header('X-Forwarded-For') || 'local';
    const now = Date.now();
    let entry = hits.get(ip);
    if (!entry || entry.reset <= now) {
      entry = { count: 0, reset: now + windowMs };
      hits.set(ip, entry);
      if (hits.size > 10_000) for (const [k, v] of hits) if (v.reset <= now) hits.delete(k);
    }
    if (++entry.count > max) return c.json({ success: false, message }, 429);
    await next();
  };
};

/** Parse a JSON body; an empty or invalid body becomes {} */
export const body = async <T = Record<string, unknown>>(c: Context): Promise<T> =>
  (await c.req.json().catch(() => ({}))) as T;

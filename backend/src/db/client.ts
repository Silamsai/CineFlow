// Data-access layer. Rows come back shaped like the API documents the frontend
// expects: `_id` instead of `id` and camelCase keys.
import { neon } from '@neondatabase/serverless';
import pg from 'pg';
import { HttpError, type PublicUser, type Screen } from '../types';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>;
export type Doc = Row & { _id: string };

interface Driver {
  query(text: string, params?: unknown[]): Promise<Row[]>;
  close(): Promise<void>;
}

/** Neon over HTTPS: no connection to open or close, ideal for Workers. */
const neonDriver = (url: string): Driver => {
  const sql = neon(url);
  return {
    query: (text, params = []) => sql.query(text, params) as Promise<Row[]>,
    close: async () => {},
  };
};

/** Any other Postgres (local, Supabase, ...) over TCP; one client per request. */
const tcpDriver = (url: string): Driver => {
  let client: pg.Client | null = null;
  // One connection runs one query at a time: chain them so callers can still use Promise.all
  let queue: Promise<unknown> = Promise.resolve();
  return {
    query(text, params = []) {
      if (!client) {
        // sslmode=require already means verify-full in pg 8; say so explicitly to skip its deprecation warning
        const connectionString = url.includes('uselibpqcompat') ? url : url.replace(/sslmode=(require|prefer|verify-ca)(?=&|$)/, 'sslmode=verify-full');
        const c = new pg.Client({ connectionString });
        client = c;
        queue = c.connect();
      }
      const c = client;
      const run = queue.then(() => c.query(text, params as unknown[])).then((r) => r.rows);
      queue = run.catch(() => {});
      return run;
    },
    async close() {
      await client?.end().catch(() => {});
    },
  };
};

const isNeonUrl = (url: string) => {
  try { return new URL(url).hostname.endsWith('.neon.tech'); } catch { return false; }
};

// Writable columns per table (camelCase key -> type). Other request-body keys
// are ignored, which also prevents mass assignment.
type ColType = 'text' | 'num' | 'bool' | 'date' | 'json' | 'uuid' | 'text[]' | 'uuid[]';
export const TABLES = {
  users: {
    email: 'text', password: 'text', googleId: 'text', firstName: 'text', lastName: 'text',
    phone: 'text', profileImage: 'text', isAdmin: 'bool', isBlocked: 'bool',
    savedTheaters: 'uuid[]', watchlist: 'uuid[]', favoriteMovies: 'json', favoriteActors: 'json',
    preferences: 'json',
  },
  movies: {
    title: 'text', description: 'text', genre: 'text[]', director: 'text', cast: 'text[]',
    duration: 'num', releaseDate: 'date', rating: 'num', language: 'text[]', format: 'text[]',
    posterUrl: 'text', bannerUrl: 'text', trailerUrl: 'text', cloudinaryPosterPublicId: 'text',
    cloudinaryBannerPublicId: 'text', isActive: 'bool', isFeatured: 'bool', isTrending: 'bool',
    isHot: 'bool', isNew: 'bool', isHouseFull: 'bool', isComingSoon: 'bool', totalReviews: 'num',
    averageRating: 'num', certificate: 'text', country: 'text', tags: 'text[]',
    tmdbId: 'num', backdropUrl: 'text', tagline: 'text', castDetails: 'json', watchProviders: 'json', popularity: 'num',
  },
  theaters: {
    name: 'text', location: 'text', city: 'text', state: 'text', pincode: 'text', latitude: 'num',
    longitude: 'num', screens: 'json', amenities: 'text[]', operatingHours: 'json',
    contactNumber: 'text', email: 'text', isActive: 'bool', rating: 'num', imageUrl: 'text',
  },
  shows: {
    movieId: 'uuid', theaterId: 'uuid', screenId: 'text', screenName: 'text', showTime: 'date',
    endTime: 'date', format: 'text', language: 'text', totalSeats: 'num', availableSeats: 'num',
    pricing: 'json', seatStatus: 'json', heldSeats: 'json', isActive: 'bool',
  },
  bookings: {
    userId: 'uuid', showId: 'uuid', movieId: 'uuid', theaterId: 'uuid', seatsBooked: 'json',
    subtotal: 'num', convenienceFee: 'num', taxes: 'num', totalPrice: 'num', bookingStatus: 'text',
    paymentStatus: 'text', paymentId: 'uuid', qrCode: 'text', ticketUrl: 'text', showDate: 'date',
    expiresAt: 'date', cancellationDate: 'date', cancellationReason: 'text', notes: 'text',
    bookingRef: 'text',
  },
  payments: {
    bookingId: 'uuid', userId: 'uuid', amount: 'num', currency: 'text', paymentMethod: 'text',
    gateway: 'text', transactionId: 'text', gatewayOrderId: 'text', gatewayPaymentId: 'text',
    gatewaySignature: 'text', paymentStatus: 'text', paymentDetails: 'json', refundId: 'text',
    refundStatus: 'text', refundAmount: 'num', refundReason: 'text', attemptCount: 'num',
    paymentDate: 'date', refundDate: 'date',
  },
  reviews: {
    movieId: 'uuid', userId: 'uuid', rating: 'num', reviewText: 'text', helpful: 'num',
    reported: 'bool', isVerifiedBooking: 'bool',
  },
} as const satisfies Record<string, Record<string, ColType>>;
export type Table = keyof typeof TABLES;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === 'string' && UUID_RE.test(v);

const toSnake = (s: string) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const toCamel = (s: string) => s.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
const col = (key: string) => `"${toSnake(key)}"`;

export const toDoc = <T = Doc>(row: Row | undefined): T | null => {
  if (!row) return null;
  const doc: Row = {};
  for (const [k, v] of Object.entries(row)) doc[k === 'id' ? '_id' : toCamel(k)] = v;
  return doc as T;
};
export const toDocs = <T = Doc>(rows: Row[]): T[] => rows.map((r) => toDoc<T>(r) as T);

/** Never send password hashes to clients */
export const publicUser = <T extends object>(user: T): Omit<T, 'password'> => {
  const { password: _password, ...rest } = user as T & { password?: unknown };
  return rest;
};

const refId = (v: unknown) => (v && typeof v === 'object' && '_id' in v ? (v as Doc)._id : v);

const toDbValue = (type: ColType, v: unknown): unknown => {
  if (v === undefined) return undefined;
  if (v === null) return null;
  switch (type) {
    case 'json': return JSON.stringify(v);
    case 'text[]':
    case 'uuid[]': return (Array.isArray(v) ? v : [v]).map(refId);
    case 'num': return v === '' ? undefined : v;
    case 'uuid': return refId(v);
    case 'date': return v instanceof Date ? v.toISOString() : v;
    default: return v;
  }
};

const cast = (type: ColType, placeholder: string) => {
  if (type === 'json') return `${placeholder}::jsonb`;
  if (type === 'text[]' || type === 'uuid[]' || type === 'uuid') return `${placeholder}::${type}`;
  return placeholder;
};

const pick = (table: Table, data: Row = {}) => {
  const spec: Record<string, ColType> = TABLES[table];
  return Object.keys(spec)
    .map((key) => ({ key, type: spec[key], value: toDbValue(spec[key], data[key]) }))
    .filter((c) => c.value !== undefined);
};

/** Give every theater screen a stable `_id` (shows reference it as screenId) */
export const normalizeScreens = (screens: unknown): Screen[] =>
  (Array.isArray(screens) ? screens : []).map((s: Partial<Screen>) => ({
    _id: s._id || crypto.randomUUID(),
    ...s,
    pricing: { standard: 150, premium: 250, vip: 400, ...(s.pricing || {}) },
  }) as Screen);

export const paging = (page: unknown, limit: unknown, defaultLimit = 20) => {
  const l = Math.min(Math.max(parseInt(String(limit), 10) || defaultLimit, 1), 100);
  const p = Math.max(parseInt(String(page), 10) || 1, 1);
  return { limit: l, offset: (p - 1) * l, page: p };
};

export class Db {
  private driver: Driver;

  constructor(url: string, opts: { tcp?: boolean } = {}) {
    if (!url) throw new HttpError(500, 'DATABASE_URL is not configured');
    this.driver = !opts.tcp && isNeonUrl(url) ? neonDriver(url) : tcpDriver(url);
  }

  query<T = Row>(text: string, params: unknown[] = []): Promise<T[]> {
    return this.driver.query(text, params) as Promise<T[]>;
  }

  async one<T = Row>(text: string, params: unknown[] = []): Promise<T> {
    return (await this.query<T>(text, params))[0];
  }

  async docs<T = Doc>(text: string, params: unknown[] = []): Promise<T[]> {
    return toDocs<T>(await this.query(text, params));
  }

  close() {
    return this.driver.close();
  }

  async insert<T = Doc>(table: Table, data: Row): Promise<T> {
    const cols = pick(table, data);
    const sql = cols.length
      ? `INSERT INTO ${table} (${cols.map((c) => col(c.key)).join(', ')}) VALUES (${cols.map((c, i) => cast(c.type, `$${i + 1}`)).join(', ')}) RETURNING *`
      : `INSERT INTO ${table} DEFAULT VALUES RETURNING *`;
    return toDoc<T>((await this.query(sql, cols.map((c) => c.value)))[0]) as T;
  }

  /** Multi-row insert in chunks (seeding, show auto-generation) */
  async insertMany<T = Doc>(table: Table, list: Row[]): Promise<T[]> {
    if (!list.length) return [];
    const spec: Record<string, ColType> = TABLES[table];
    const keys = Object.keys(spec).filter((k) => list.some((d) => d[k] !== undefined));
    const out: T[] = [];
    for (let i = 0; i < list.length; i += 500) {
      const values: unknown[] = [];
      const tuples = list.slice(i, i + 500).map((d) => `(${keys.map((k) => {
        const v = toDbValue(spec[k], d[k]);
        if (v === undefined) return 'DEFAULT';
        values.push(v);
        return cast(spec[k], `$${values.length}`);
      }).join(', ')})`);
      const rows = await this.query(
        `INSERT INTO ${table} (${keys.map(col).join(', ')}) VALUES ${tuples.join(', ')} RETURNING *`,
        values,
      );
      out.push(...toDocs<T>(rows));
    }
    return out;
  }

  async findById<T = Doc>(table: Table, id: unknown): Promise<T | null> {
    if (!isUuid(id)) return null;
    return toDoc<T>((await this.query(`SELECT * FROM ${table} WHERE id = $1`, [id]))[0]);
  }

  async updateById<T = Doc>(table: Table, id: unknown, data: Row): Promise<T | null> {
    if (!isUuid(id)) return null;
    const cols = pick(table, data);
    if (!cols.length) return this.findById<T>(table, id);
    const sets = cols.map((c, i) => `${col(c.key)} = ${cast(c.type, `$${i + 1}`)}`);
    const rows = await this.query(
      `UPDATE ${table} SET ${sets.join(', ')}, updated_at = now() WHERE id = $${cols.length + 1} RETURNING *`,
      [...cols.map((c) => c.value), id],
    );
    return toDoc<T>(rows[0]);
  }

  async deleteById<T = Doc>(table: Table, id: unknown): Promise<T | null> {
    if (!isUuid(id)) return null;
    return toDoc<T>((await this.query(`DELETE FROM ${table} WHERE id = $1 RETURNING *`, [id]))[0]);
  }

  /**
   * Replace id fields with the referenced row, like Mongoose .populate().
   * `fields` limits the columns returned (`_id` is always included).
   */
  async populate<D extends Row>(docs: D | D[] | null, field: string, table: Table, fields?: string[]) {
    const list = (Array.isArray(docs) ? docs : [docs]).filter((d): d is D => !!d);
    const ids = new Set<string>();
    for (const d of list) {
      const v = d[field];
      if (Array.isArray(v)) v.forEach((x) => isUuid(x) && ids.add(x));
      else if (isUuid(v)) ids.add(v);
    }
    let map = new Map<string, Row>();
    if (ids.size) {
      const cols = fields ? ['id', ...fields.map(toSnake)].map((c) => `"${c}"`).join(', ') : '*';
      const rows = await this.query(`SELECT ${cols} FROM ${table} WHERE id = ANY($1::uuid[])`, [[...ids]]);
      map = new Map(rows.map((r) => {
        const doc = toDoc(r) as Doc;
        return [r.id as string, table === 'users' ? publicUser(doc) : doc];
      }));
    }
    for (const d of list as Row[]) {
      const v = d[field];
      if (Array.isArray(v)) d[field] = v.map((x) => map.get(x)).filter(Boolean);
      else if (v) d[field] = map.get(v) || null;
    }
    return docs;
  }

  /** '-createdAt' -> 'ORDER BY "created_at" DESC' (only known columns allowed) */
  orderBy(table: Table, sort: unknown, fallback = '-createdAt') {
    const allowed = new Set([...Object.keys(TABLES[table]), 'createdAt', 'updatedAt']);
    const raw = String(sort || fallback).trim();
    const desc = raw.startsWith('-');
    let key = raw.replace(/^[-+]/, '');
    if (!allowed.has(key)) key = fallback.replace(/^-/, '');
    return `ORDER BY ${col(key)} ${desc ? 'DESC' : 'ASC'}`;
  }
}

export type { PublicUser };

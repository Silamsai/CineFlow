// Keeps the movies table in step with TMDB: India's "now playing" and "upcoming"
// lists, with full details. Runs on a Cloudflare cron (src/index.ts), from the
// admin API, and locally via `npm run db:sync-tmdb`.
import type { Db } from '../db/client';
import { listMovies, movieDetails, type TmdbListMovie, type TmdbMovie } from '../lib/tmdb';
import { ensureShows, type ScheduleResult } from './schedule';

export interface SyncOptions {
  /** Max detail lookups per run. Workers' free plan allows 50 outbound requests per invocation. */
  maxMovies?: number;
  /** Also hide the built-in demo movies (rows without a TMDB id) */
  hideDemo?: boolean;
}

export interface SyncResult { fetched: number; upserted: number; nowShowing: number; comingSoon: number; failed: number; shows: ScheduleResult }

const DAY = 24 * 60 * 60 * 1000;

// Columns written by the sync. Admin-controlled flags (is_featured, is_house_full,
// format, tags) are never overwritten after the first insert.
const SYNC_COLUMNS: [keyof Row, string, string?][] = [
  ['tmdbId', 'tmdb_id'], ['title', 'title'], ['description', 'description'], ['tagline', 'tagline'],
  ['genre', 'genre', 'text[]'], ['director', 'director'], ['cast', '"cast"', 'text[]'], ['castDetails', 'cast_details', 'jsonb'],
  ['duration', 'duration'], ['releaseDate', 'release_date', 'timestamptz'], ['language', 'language', 'text[]'],
  ['posterUrl', 'poster_url'], ['bannerUrl', 'banner_url'], ['backdropUrl', 'backdrop_url'], ['trailerUrl', 'trailer_url'],
  ['averageRating', 'average_rating'], ['rating', 'rating'], ['totalReviews', 'total_reviews'], ['popularity', 'popularity'],
  ['certificate', 'certificate'], ['country', 'country'], ['watchProviders', 'watch_providers', 'jsonb'],
  ['isComingSoon', 'is_coming_soon'], ['isTrending', 'is_trending'], ['isHot', 'is_hot'], ['isNew', 'is_new'],
];
type Row = TmdbMovie & { isComingSoon: boolean; isTrending: boolean; isHot: boolean; isNew: boolean };

export async function syncTmdbMovies(db: Db, apiKey: string, opts: SyncOptions = {}): Promise<SyncResult> {
  if (!apiKey) throw new Error('TMDB_API_KEY is not configured');
  // ~32 detail calls + list calls + ~8 database calls stays under the free plan's 50
  const maxMovies = opts.maxMovies ?? 32;
  const today = Date.now();

  const [nowPlaying, upcoming] = await Promise.all([listMovies(apiKey, 'now_playing'), listMovies(apiKey, 'upcoming')]);

  // Now playing first (by popularity), then genuinely future releases
  const byPopularity = (a: TmdbListMovie, b: TmdbListMovie) => b.popularity - a.popularity;
  const nowIds = new Set(nowPlaying.map((m) => m.id));
  const picks = [
    ...[...nowPlaying].sort(byPopularity),
    ...upcoming.filter((m) => !nowIds.has(m.id) && Date.parse(m.release_date) > today).sort(byPopularity),
  ].slice(0, maxMovies);
  const trendingIds = new Set([...nowPlaying].sort(byPopularity).slice(0, 8).map((m) => m.id));

  // Fetch details a few at a time
  const rows: Row[] = [];
  let failed = 0;
  for (let i = 0; i < picks.length; i += 6) {
    const batch = await Promise.allSettled(picks.slice(i, i + 6).map((m) => movieDetails(apiKey, m.id)));
    for (const r of batch) {
      if (r.status === 'rejected') { failed++; continue; }
      const m = r.value;
      const released = m.releaseDate ? Date.parse(m.releaseDate) : 0;
      const comingSoon = !nowIds.has(m.tmdbId) && released > today;
      rows.push({
        ...m,
        isComingSoon: comingSoon,
        isTrending: trendingIds.has(m.tmdbId),
        isHot: trendingIds.has(m.tmdbId),
        isNew: !comingSoon && released > today - 14 * DAY,
      });
    }
  }
  if (!rows.length) throw new Error(`TMDB sync fetched no movie details (${failed} failed)`);

  // One multi-row upsert keyed on tmdb_id
  const values: unknown[] = [];
  const tuples = rows.map((row) => `(${SYNC_COLUMNS.map(([key, , cast]) => {
    const v = row[key];
    values.push(cast === 'jsonb' ? JSON.stringify(v) : v);
    return cast ? `$${values.length}::${cast}` : `$${values.length}`;
  }).join(', ')}, true, now())`);
  const cols = SYNC_COLUMNS.map(([, col]) => col);
  const updates = cols.filter((c) => c !== 'tmdb_id').map((c) => `${c} = EXCLUDED.${c}`);
  await db.query(
    `INSERT INTO movies (${cols.join(', ')}, is_active, synced_at) VALUES ${tuples.join(', ')}
     ON CONFLICT (tmdb_id) DO UPDATE SET ${updates.join(', ')}, is_active = true, synced_at = now(), updated_at = now()`,
    values,
  );

  // Synced movies that dropped off both lists stop showing as "now playing"
  await db.query(
    `UPDATE movies SET is_trending = false, is_hot = false, updated_at = now()
     WHERE tmdb_id IS NOT NULL AND NOT (tmdb_id = ANY($1::int[]))`,
    [rows.map((r) => r.tmdbId)],
  );
  if (opts.hideDemo) await db.query('UPDATE movies SET is_active = false, updated_at = now() WHERE tmdb_id IS NULL');

  // Give every cinema a programme for the next few days
  const shows = await ensureShows(db);

  return {
    fetched: picks.length,
    upserted: rows.length,
    nowShowing: rows.filter((r) => !r.isComingSoon).length,
    comingSoon: rows.filter((r) => r.isComingSoon).length,
    failed,
    shows,
  };
}

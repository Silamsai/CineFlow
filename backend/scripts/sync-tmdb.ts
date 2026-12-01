// Pull India's now-playing and upcoming movies from TMDB into the database.
//   npm run db:sync-tmdb               add/update TMDB movies
//   npm run db:sync-tmdb -- --hide-demo   also hide the built-in demo movies
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Db } from '../src/db/client';
import { syncTmdbMovies } from '../src/services/tmdbSync';

const db = new Db(process.env.DATABASE_URL || '', { tcp: true });
try {
  // Create any missing tables first, so this works on a fresh database too
  await db.query(readFileSync(join(import.meta.dirname, '../src/db/schema.sql'), 'utf8'));
  const result = await syncTmdbMovies(db, process.env.TMDB_API_KEY || '', {
    maxMovies: 60, // no per-request limit when run locally
    hideDemo: process.argv.includes('--hide-demo'),
  });
  console.log('TMDB sync complete:', result);
} catch (err) {
  console.error('TMDB sync failed:', (err as Error).message);
  process.exitCode = 1;
} finally {
  await db.close();
}

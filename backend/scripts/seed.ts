// Loads sample movies, theaters, shows and the admin user: `npm run db:seed`
// Runs the migration first, so it also works on an empty database.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Db, normalizeScreens } from '../src/db/client';
import { hashPassword } from '../src/lib/password';
import type { Movie, Theater } from '../src/types';
import { ensureShows } from '../src/services/schedule';
import { MOCK_MOVIES, THEATERS } from './seed-data';

const db = new Db(process.env.DATABASE_URL || '', { tcp: true });

try {
  console.log('Creating tables...');
  await db.query(readFileSync(join(import.meta.dirname, '../src/db/schema.sql'), 'utf8'));

  // Clear catalogue (bookings are kept; their show/movie links become null)
  console.log('Clearing old movies, theaters and shows...');
  await db.query('DELETE FROM shows');
  await db.query('DELETE FROM movies');
  await db.query('DELETE FROM theaters');

  console.log('Seeding admin user...');
  await db.query(
    `INSERT INTO users (email, password, first_name, last_name, is_admin)
     VALUES ('admin@cineflow.com', $1, 'CineFlow', 'Admin', true)
     ON CONFLICT (email) DO UPDATE SET password = EXCLUDED.password, is_admin = true, updated_at = now()`,
    [await hashPassword('Admin@123')],
  );
  console.log('Admin user: admin@cineflow.com / Admin@123');

  const movies = await db.insertMany<Movie>('movies', MOCK_MOVIES);
  console.log(`Seeded ${movies.length} movies.`);
  const theaters = await db.insertMany<Theater>('theaters', THEATERS.map((t) => ({ ...t, screens: normalizeScreens(t.screens) })));
  console.log(`Seeded ${theaters.length} theaters.`);

  // A programme for every cinema for the next few days
  const shows = await ensureShows(db);
  console.log(`Scheduled ${shows.added} shows across ${shows.cinemas} cinemas.`);
  console.log('🎉 Database seeding completed');
} catch (err) {
  console.error('❌ Seeding failed:', (err as Error).message);
  process.exitCode = 1;
} finally {
  await db.close();
}

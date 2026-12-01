// Loads sample movies, theaters, shows and the admin user: `npm run db:seed`
// Runs the migration first, so it also works on an empty database.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Db, normalizeScreens } from '../src/db/client';
import { hashPassword } from '../src/lib/password';
import type { Movie, Show, Theater } from '../src/types';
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

  // Shows for the next 3 days: 10:00, 14:00, 18:00, 21:30
  const shows: Partial<Show>[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  for (let i = 0; i < 3; i++) {
    const day = new Date(today);
    day.setDate(today.getDate() + i);
    for (const movie of movies) {
      if (movie.isComingSoon) continue;
      const languages = movie.language?.length ? movie.language : ['Hindi'];
      for (const theater of theaters) {
        const screen = theater.screens[0];
        const format = movie.format.filter((f) => screen.name.includes(f) || f === '2D')[0] || '2D';
        [10, 14, 18, 21.5].forEach((hour, idx) => {
          const showTime = new Date(day);
          showTime.setHours(Math.floor(hour), (hour % 1) * 60, 0, 0);
          const endTime = new Date(showTime);
          endTime.setMinutes(showTime.getMinutes() + (movie.duration || 150));
          shows.push({
            movieId: movie._id, theaterId: theater._id, screenId: screen._id, screenName: screen.name,
            showTime, endTime, format, language: languages[idx % languages.length],
            totalSeats: screen.totalSeats, availableSeats: screen.totalSeats, pricing: screen.pricing,
            seatStatus: Array.from({ length: screen.rows }, () => Array(screen.columns).fill('available')),
            heldSeats: [],
          });
        });
      }
    }
  }
  console.log(`Seeded ${(await db.insertMany('shows', shows)).length} shows.`);
  console.log('🎉 Database seeding completed');
} catch (err) {
  console.error('❌ Seeding failed:', (err as Error).message);
  process.exitCode = 1;
} finally {
  await db.close();
}

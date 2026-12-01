// Builds a realistic programme for every cinema: each cinema shows the films
// that suit its city (regional-language films first, then the most popular),
// at Indian show times, for the next few days. Safe to run repeatedly: it only
// adds shows that don't exist yet.
import type { Db } from '../db/client';
import { istTime } from '../lib/time';
import type { Movie, Show, Theater } from '../types';

/** Languages audiences in each city watch most, in order */
export const CITY_LANGUAGES: Record<string, string[]> = {
  Mumbai: ['Hindi', 'Marathi', 'English'],
  'Delhi NCR': ['Hindi', 'Punjabi', 'English'],
  Bangalore: ['Kannada', 'English', 'Hindi', 'Tamil', 'Telugu'],
  Hyderabad: ['Telugu', 'Hindi', 'English'],
  Chennai: ['Tamil', 'English', 'Telugu'],
  Kolkata: ['Bengali', 'Hindi', 'English'],
  Pune: ['Marathi', 'Hindi', 'English'],
  Kochi: ['Malayalam', 'Tamil', 'English'],
  Ahmedabad: ['Gujarati', 'Hindi', 'English'],
  Jaipur: ['Hindi', 'English'],
  Chandigarh: ['Punjabi', 'Hindi', 'English'],
  Visakhapatnam: ['Telugu', 'Hindi', 'English'],
  Coimbatore: ['Tamil', 'Malayalam', 'English'],
  Indore: ['Hindi', 'English'],
  Bhopal: ['Hindi', 'English'],
};

const SLOTS: [number, number][] = [[9, 30], [12, 45], [16, 0], [19, 15], [22, 30]];
const DAYS = 4;
const MOVIES_PER_CINEMA = 9;
const MIN_CINEMAS_PER_MOVIE = 2;

/** Small stable hash so the same cinema/movie/day always gets the same slots */
const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
};

const fit = (movie: Movie, city: string, maxPopularity: number) => {
  const langs = CITY_LANGUAGES[city] ?? ['Hindi', 'English'];
  const primary = movie.language?.[0] ?? '';
  const rank = langs.indexOf(primary);
  const languageBonus = rank === 0 ? 2 : rank > 0 ? 1.2 - rank * 0.2 : primary === 'English' ? 0.5 : 0;
  return languageBonus + (movie.popularity || movie.averageRating / 10 || 0) / maxPopularity;
};

export interface ScheduleResult { added: number; cinemas: number; movies: number; removed: number }

export async function ensureShows(db: Db): Promise<ScheduleResult> {
  // Drop unbooked future shows of movies that are no longer active
  const removed = await db.query(
    `DELETE FROM shows s USING movies m
     WHERE m.id = s.movie_id AND NOT m.is_active AND s.show_time >= now()
       AND NOT EXISTS (SELECT 1 FROM bookings b WHERE b.show_id = s.id)
     RETURNING s.id`,
  );

  const [movies, theaters, existing] = await Promise.all([
    db.docs<Movie>('SELECT * FROM movies WHERE is_active AND NOT is_coming_soon'),
    db.docs<Theater>("SELECT * FROM theaters WHERE is_active AND jsonb_array_length(screens) > 0 ORDER BY created_at"),
    db.query<{ theater_id: string; movie_id: string; show_time: Date }>(
      'SELECT theater_id, movie_id, show_time FROM shows WHERE show_time >= now()',
    ),
  ]);
  if (!movies.length || !theaters.length) return { added: 0, cinemas: theaters.length, movies: movies.length, removed: removed.length };

  const maxPopularity = Math.max(1, ...movies.map((m) => m.popularity || m.averageRating / 10 || 0));

  // Each cinema picks the films that best suit its city
  const lineup = new Map<string, Movie[]>();
  for (const t of theaters) {
    lineup.set(t._id, [...movies].sort((a, b) => fit(b, t.city, maxPopularity) - fit(a, t.city, maxPopularity)).slice(0, MOVIES_PER_CINEMA));
  }
  // Every film plays in at least a couple of cinemas, in the cities that suit it best
  for (const m of movies) {
    const playing = theaters.filter((t) => lineup.get(t._id)!.some((x) => x._id === m._id)).length;
    if (playing >= MIN_CINEMAS_PER_MOVIE) continue;
    [...theaters]
      .filter((t) => !lineup.get(t._id)!.some((x) => x._id === m._id))
      .sort((a, b) => fit(m, b.city, maxPopularity) - fit(m, a.city, maxPopularity))
      .slice(0, MIN_CINEMAS_PER_MOVIE - playing)
      .forEach((t) => lineup.get(t._id)!.push(m));
  }

  const have = new Set(existing.map((r) => `${r.theater_id}|${r.movie_id}|${new Date(r.show_time).toISOString()}`));
  const soon = Date.now() + 30 * 60 * 1000;
  const fresh: Partial<Show>[] = [];

  for (const t of theaters) {
    lineup.get(t._id)!.forEach((movie, rank) => {
      const perDay = rank < 3 ? 3 : 2;
      for (let day = 0; day < DAYS; day++) {
        const h = hash(`${t._id}|${movie._id}|${day}`);
        for (let k = 0; k < perDay; k++) {
          const [hour, minute] = SLOTS[(h + k * 2) % SLOTS.length];
          const showTime = istTime(day, hour, minute);
          if (showTime.getTime() < soon) continue;
          if (have.has(`${t._id}|${movie._id}|${showTime.toISOString()}`)) continue;
          const screen = t.screens[(h + k) % t.screens.length];
          fresh.push({
            movieId: movie._id,
            theaterId: t._id,
            screenId: screen._id,
            screenName: screen.name,
            showTime,
            endTime: new Date(showTime.getTime() + ((movie.duration || 150) + 15) * 60 * 1000),
            format: /imax/i.test(screen.name) ? 'IMAX' : '2D',
            language: movie.language?.[0] || 'Hindi',
            totalSeats: screen.totalSeats,
            availableSeats: screen.totalSeats,
            pricing: screen.pricing,
            seatStatus: Array.from({ length: screen.rows }, () => Array(screen.columns).fill('available')),
            heldSeats: [],
          });
        }
      }
    });
  }

  await db.insertMany('shows', fresh);
  return { added: fresh.length, cinemas: theaters.length, movies: movies.length, removed: removed.length };
}

// Minimal TMDB (themoviedb.org) v3 client. Data courtesy of TMDB; the frontend
// shows the required attribution. https://developer.themoviedb.org/docs
import type { CastMember, WatchProvider } from '../types';

const API = 'https://api.themoviedb.org/3';
const IMG = 'https://image.tmdb.org/t/p';
export const REGION = 'IN';

export interface TmdbListMovie {
  id: number;
  title: string;
  release_date: string;
  popularity: number;
}

interface TmdbDetails {
  id: number;
  title: string;
  overview: string;
  tagline: string;
  runtime: number | null;
  release_date: string;
  original_language: string;
  spoken_languages: { iso_639_1: string; english_name: string }[];
  genres: { name: string }[];
  poster_path: string | null;
  backdrop_path: string | null;
  vote_average: number;
  vote_count: number;
  popularity: number;
  origin_country?: string[];
  credits?: {
    cast: { name: string; character: string; profile_path: string | null; order: number }[];
    crew: { name: string; job: string }[];
  };
  videos?: { results: { key: string; site: string; type: string; official: boolean }[] };
  release_dates?: { results: { iso_3166_1: string; release_dates: { certification: string }[] }[] };
  'watch/providers'?: { results: Record<string, Partial<Record<'flatrate' | 'rent' | 'buy', { provider_name: string; logo_path: string }[]>>> };
}

const LANGUAGES: Record<string, string> = {
  hi: 'Hindi', en: 'English', ta: 'Tamil', te: 'Telugu', ml: 'Malayalam', kn: 'Kannada', bn: 'Bengali',
  mr: 'Marathi', pa: 'Punjabi', gu: 'Gujarati', ja: 'Japanese', ko: 'Korean', zh: 'Chinese', fr: 'French', es: 'Spanish',
};
const langName = (code: string, fallback?: string) => LANGUAGES[code] ?? fallback ?? code.toUpperCase();

const img = (size: string, path: string | null) => (path ? `${IMG}/${size}${path}` : '');

/** GET with retries (TMDB connections are occasionally reset) */
const get = async <T>(apiKey: string, path: string, params: Record<string, string> = {}): Promise<T> => {
  const qs = new URLSearchParams({ api_key: apiKey, language: 'en-US', ...params });
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(`${API}${path}?${qs}`, { headers: { Accept: 'application/json' } });
      if (res.status === 401) throw new Error('TMDB rejected the API key');
      if (!res.ok) throw new Error(`TMDB ${path} failed: ${res.status}`);
      return (await res.json()) as T;
    } catch (err) {
      lastError = err;
      if (err instanceof Error && err.message.includes('API key')) break;
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
  }
  throw lastError;
};

export const listMovies = async (apiKey: string, list: 'now_playing' | 'upcoming', page = 1) =>
  (await get<{ results: TmdbListMovie[] }>(apiKey, `/movie/${list}`, { region: REGION, page: String(page) })).results;

/** Full details for one movie, mapped to CineFlow's movie columns (camelCase) */
export const movieDetails = async (apiKey: string, id: number) => {
  const m = await get<TmdbDetails>(apiKey, `/movie/${id}`, { append_to_response: 'credits,videos,release_dates,watch/providers' });

  const certificate = m.release_dates?.results
    .find((r) => r.iso_3166_1 === REGION)?.release_dates
    .map((d) => d.certification.trim())
    .find(Boolean) ?? '';

  const trailer = m.videos?.results
    .filter((v) => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser'))
    .sort((a, b) => Number(b.type === 'Trailer') - Number(a.type === 'Trailer') || Number(b.official) - Number(a.official))[0];

  const cast: CastMember[] = (m.credits?.cast ?? [])
    .sort((a, b) => a.order - b.order)
    .slice(0, 12)
    .map((c) => ({ name: c.name, character: c.character, profileUrl: img('w185', c.profile_path) }));

  const providers = m['watch/providers']?.results?.[REGION] ?? {};
  const seen = new Set<string>();
  const watchProviders: WatchProvider[] = ([['flatrate', 'stream'], ['rent', 'rent'], ['buy', 'buy']] as const)
    .flatMap(([key, type]) => (providers[key] ?? []).map((p) => ({ name: p.provider_name, logoUrl: img('w92', p.logo_path), type })))
    .filter((p) => !seen.has(p.name) && seen.add(p.name));

  const languages = [
    langName(m.original_language),
    ...m.spoken_languages.map((l) => langName(l.iso_639_1, l.english_name)),
  ].filter((v, i, a) => v && a.indexOf(v) === i).slice(0, 4);

  return {
    tmdbId: m.id,
    title: m.title,
    description: m.overview || '',
    tagline: m.tagline || '',
    genre: m.genres.map((g) => g.name),
    director: m.credits?.crew.find((c) => c.job === 'Director')?.name ?? '',
    cast: cast.map((c) => c.name),
    castDetails: cast,
    duration: m.runtime || null,
    releaseDate: m.release_date || null,
    language: languages,
    posterUrl: img('w500', m.poster_path),
    bannerUrl: img('w1280', m.backdrop_path),
    backdropUrl: img('w1280', m.backdrop_path),
    trailerUrl: trailer ? `https://www.youtube.com/watch?v=${trailer.key}` : '',
    averageRating: Math.round(m.vote_average * 10) / 10,
    rating: Math.round(m.vote_average * 10) / 10,
    totalReviews: m.vote_count,
    popularity: m.popularity,
    certificate,
    country: m.origin_country?.[0] ?? '',
    watchProviders,
  };
};

export type TmdbMovie = Awaited<ReturnType<typeof movieDetails>>;

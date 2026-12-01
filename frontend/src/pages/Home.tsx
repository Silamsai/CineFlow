import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import type { IconType } from 'react-icons';
import { SiNetflix, SiJio, SiSony, SiAppletv, SiYoutube, SiCrunchyroll, SiMubi } from 'react-icons/si';
import { FaAmazon } from 'react-icons/fa';
import { Star, Clock, ArrowRight, ArrowUpRight, Ticket, Film, CalendarDays, Monitor, Play, MapPin } from '../components/ui/icons';
import { movieService } from '../services';
import { useUIStore } from '../store';
import { LANGUAGES, GENRES, FORMATS } from '../data/mockMovies';
import PosterCard, { PosterCardSkeleton } from '../components/Movies/PosterCard';
import { posterFallback, ratingOf } from '../utils/movie';
import type { Movie } from '../types';

// ── Streaming platforms (brand logos from react-icons) ───────────────────────
interface OttPlatform { name: string; tagline: string; url: string; color: string; Icon: IconType }

const OTT_PLATFORMS: OttPlatform[] = [
  { name: 'Netflix', tagline: 'Blockbusters & originals', url: 'https://www.netflix.com', color: '#E50914', Icon: SiNetflix },
  { name: 'Prime Video', tagline: 'New releases every week', url: 'https://www.primevideo.com', color: '#00A8E1', Icon: FaAmazon },
  { name: 'JioHotstar', tagline: 'Live cricket & Disney hits', url: 'https://www.jiohotstar.com', color: '#1F80E0', Icon: SiJio },
  { name: 'SonyLIV', tagline: 'Sports, shows & films', url: 'https://www.sonyliv.com', color: '#F5A623', Icon: SiSony },
  { name: 'Apple TV+', tagline: 'Award-winning originals', url: 'https://tv.apple.com', color: '#9CA3AF', Icon: SiAppletv },
  { name: 'YouTube', tagline: 'Trailers, rentals & more', url: 'https://www.youtube.com/movies', color: '#FF0033', Icon: SiYoutube },
  { name: 'Crunchyroll', tagline: 'The home of anime', url: 'https://www.crunchyroll.com', color: '#F47521', Icon: SiCrunchyroll },
  { name: 'MUBI', tagline: 'Hand-picked world cinema', url: 'https://mubi.com', color: '#5B8CFF', Icon: SiMubi },
];

const formatRuntime = (min?: number) => (min ? `${Math.floor(min / 60)}h ${min % 60}m` : null);

// ── Hero ──────────────────────────────────────────────────────────────────────
function Hero({ movies, city }: { movies: Movie[]; city: string }) {
  const [index, setIndex] = useState(0);
  const movie = movies[index];

  if (!movie) {
    return (
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-8">
        <div className="panel p-10 sm:p-14">
          <p className="eyebrow mb-3">Now showing in {city}</p>
          <h1 className="text-4xl sm:text-5xl font-bold max-w-xl leading-[1.05]">Book movie tickets in seconds.</h1>
          <Link to="/movies" className="btn-primary btn-lg mt-8">Browse movies <ArrowRight className="w-4 h-4" /></Link>
        </div>
      </section>
    );
  }

  const meta = [formatRuntime(movie.duration), movie.certificate, movie.language?.slice(0, 2).join(', ')].filter(Boolean);
  const rating = ratingOf(movie);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8">
      <div className="relative overflow-hidden rounded-3xl border border-cinema-border bg-cinema-dark">
        <AnimatePresence mode="wait">
          <motion.img key={movie._id} src={movie.posterUrl} alt="" aria-hidden="true"
            initial={{ opacity: 0 }} animate={{ opacity: 0.35 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }}
            className="absolute inset-0 w-full h-full object-cover blur-2xl scale-110" />
        </AnimatePresence>
        <div className="absolute inset-0 bg-gradient-to-r from-cinema-dark via-cinema-dark/90 to-cinema-dark/40" />

        <div className="relative grid md:grid-cols-[1fr_auto] gap-8 p-6 sm:p-10 lg:p-12 items-center">
          <motion.div key={movie._id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
            <p className="eyebrow mb-4 flex items-center gap-2"><MapPin className="w-3.5 h-3.5" /> Now showing in {city}</p>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.02] max-w-2xl text-balance">{movie.title}</h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-5 text-sm text-cinema-muted">
              {rating && <span className="flex items-center gap-1.5 text-cinema-off-white font-semibold"><Star className="w-4 h-4 text-amber-400" /> {rating}/10</span>}
              {meta.map(m => <span key={m}>{m}</span>)}
            </div>
            {movie.description && <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-cinema-muted line-clamp-3">{movie.description}</p>}
            <div className="flex flex-wrap gap-3 mt-8">
              <Link to={`/movies/${movie._id}`} className="btn-primary btn-lg"><Ticket className="w-4 h-4" /> Book tickets</Link>
              {movie.trailerUrl
                ? <a href={movie.trailerUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary btn-lg"><Play className="w-4 h-4" /> Watch trailer</a>
                : <Link to={`/movies/${movie._id}`} className="btn-secondary btn-lg">View details</Link>}
            </div>
          </motion.div>

          <img src={movie.posterUrl || posterFallback(movie.title)} alt={`${movie.title} poster`}
            onError={e => { e.currentTarget.src = posterFallback(movie.title); }}
            className="hidden md:block w-56 lg:w-64 aspect-[2/3] object-cover rounded-2xl border border-white/10 shadow-pop" />
        </div>

        {movies.length > 1 && (
          <div className="relative flex gap-2 px-6 sm:px-10 lg:px-12 pb-6 sm:pb-8" role="tablist" aria-label="Featured movies">
            {movies.map((m, i) => (
              <button key={m._id} role="tab" aria-selected={i === index} aria-label={m.title} onClick={() => setIndex(i)}
                className={`h-1.5 rounded-full transition-all ${i === index ? 'w-10 bg-cinema-red' : 'w-5 bg-white/25 hover:bg-white/40'}`} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function SectionHeader({ icon: Icon, title, count, action }: { icon: IconType; title: string; count?: number; action?: { to: string; label: string } }) {
  return (
    <div className="flex items-end justify-between gap-4 mb-5">
      <h2 className="text-2xl font-bold flex items-center gap-2.5">
        <Icon className="w-5 h-5 text-cinema-red-light" /> {title}
        {count !== undefined && <span className="text-sm font-body font-normal text-cinema-muted tracking-normal">{count} movies</span>}
      </h2>
      {action && (
        <Link to={action.to} className="text-sm font-medium text-cinema-muted hover:text-cinema-off-white flex items-center gap-1">
          {action.label} <ArrowRight className="w-4 h-4" />
        </Link>
      )}
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function Home() {
  const [language, setLanguage] = useState('All');
  const [genre, setGenre] = useState('All');
  const [format, setFormat] = useState('All');
  const { selectedCity, setCityPickerOpen } = useUIStore();

  const { data: moviesRes, isLoading } = useQuery({
    queryKey: ['movies', 'city', selectedCity],
    // Only movies with upcoming shows at cinemas in this city (plus coming-soon titles)
    queryFn: () => movieService.getAll({ limit: 100, city: selectedCity, sort: 'cityShows' }),
  });

  const allMovies = useMemo(() => moviesRes?.data?.data || [], [moviesRes]);
  const nowShowing = useMemo(() => allMovies.filter(m => !m.isComingSoon), [allMovies]);
  const comingSoon = useMemo(() => allMovies.filter(m => m.isComingSoon), [allMovies]);
  const featured = useMemo(() => {
    const hot = nowShowing.filter(m => m.isHot);
    return (hot.length ? hot : [...nowShowing].sort((a, b) => (b.averageRating ?? 0) - (a.averageRating ?? 0))).slice(0, 5);
  }, [nowShowing]);

  const filtered = useMemo(() => nowShowing.filter(m =>
    (language === 'All' || m.language?.includes(language)) &&
    (genre === 'All' || m.genre?.includes(genre)) &&
    (format === 'All' || m.format?.includes(format)),
  ), [nowShowing, language, genre, format]);

  const filtersActive = language !== 'All' || genre !== 'All' || format !== 'All';
  const clearFilters = () => { setLanguage('All'); setGenre('All'); setFormat('All'); };

  return (
    <div className="pb-8">
      {isLoading ? (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-8"><div className="h-[420px] rounded-3xl shimmer" /></div>
      ) : (
        <Hero movies={featured} city={selectedCity} />
      )}

      {/* Filters */}
      <div className="sticky top-16 z-30 mt-10 bg-cinema-black/90 backdrop-blur-xl border-y border-cinema-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-3">
          <div className="flex gap-2 overflow-x-auto no-scrollbar flex-1" role="group" aria-label="Filter by language">
            {LANGUAGES.map(l => (
              <button key={l} onClick={() => setLanguage(l)} aria-pressed={language === l}
                className={`chip ${language === l ? 'chip-active' : ''}`}>{l === 'All' ? 'All languages' : l}</button>
            ))}
          </div>
          <label className="sr-only" htmlFor="genre-filter">Genre</label>
          <select id="genre-filter" value={genre} onChange={e => setGenre(e.target.value)} className="input-field h-9 w-auto rounded-full text-[13px] hidden sm:block">
            {GENRES.map(g => <option key={g} value={g}>{g === 'All' ? 'All genres' : g}</option>)}
          </select>
          <label className="sr-only" htmlFor="format-filter">Format</label>
          <select id="format-filter" value={format} onChange={e => setFormat(e.target.value)} className="input-field h-9 w-auto rounded-full text-[13px] hidden sm:block">
            {FORMATS.map(f => <option key={f} value={f}>{f === 'All' ? 'All formats' : f}</option>)}
          </select>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-10 space-y-16">
        {/* Now showing */}
        <section aria-labelledby="now-showing">
          <SectionHeader icon={Film} title={`Now showing in ${selectedCity}`} count={isLoading ? undefined : filtered.length} action={{ to: '/movies', label: 'All movies' }} />
          {isLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-4 gap-y-8">
              {Array.from({ length: 6 }, (_, i) => <PosterCardSkeleton key={i} />)}
            </div>
          ) : filtered.length === 0 ? (
            <div className="panel p-12 text-center">
              <Film className="w-10 h-10 mx-auto text-cinema-muted" />
              {nowShowing.length === 0 ? (
                <>
                  <p className="mt-4 font-semibold">No shows in {selectedCity} yet</p>
                  <p className="text-sm text-cinema-muted mt-1">CineFlow cinemas are coming to {selectedCity} soon. Pick a nearby city to book now.</p>
                  <button onClick={() => setCityPickerOpen(true)} className="btn-primary btn-sm mt-5"><MapPin className="w-4 h-4" /> Change city</button>
                </>
              ) : (
                <>
                  <p className="mt-4 font-semibold">No movies match these filters</p>
                  <p className="text-sm text-cinema-muted mt-1">Try a different language, genre or format.</p>
                  {filtersActive && <button onClick={clearFilters} className="btn-secondary btn-sm mt-5">Clear filters</button>}
                </>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-4 gap-y-8">
              {filtered.map(m => <PosterCard key={m._id} movie={m} />)}
            </div>
          )}
        </section>

        {/* Coming soon */}
        {comingSoon.length > 0 && (
          <section>
            <SectionHeader icon={CalendarDays} title="Coming soon" />
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {comingSoon.map(m => (
                <Link key={m._id} to={`/movies/${m._id}`} className="card card-hover p-4 flex items-center gap-4">
                  <img src={m.posterUrl || posterFallback(m.title, 96, 144)} alt="" onError={e => { e.currentTarget.src = posterFallback(m.title, 96, 144); }}
                    className="w-16 h-24 rounded-xl object-cover flex-shrink-0" />
                  <div className="min-w-0">
                    <h3 className="font-body font-semibold tracking-normal truncate">{m.title}</h3>
                    <p className="text-xs text-cinema-muted mt-1 truncate">{m.genre?.slice(0, 2).join(', ')}</p>
                    <p className="text-xs font-semibold text-cinema-red-light mt-2 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      {m.releaseDate ? `Releases ${new Date(m.releaseDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}` : 'Release date soon'}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Stream at home */}
        <section>
          <div className="flex items-end justify-between gap-4 mb-5">
            <div>
              <h2 className="text-2xl font-bold flex items-center gap-2.5"><Monitor className="w-5 h-5 text-cinema-red-light" /> Stream at home</h2>
              <p className="text-sm text-cinema-muted mt-1">Missed it in theatres? Catch it on your favourite platform.</p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3">
            {OTT_PLATFORMS.map(({ name, tagline, url, color, Icon }) => (
              <a key={name} href={url} target="_blank" rel="noopener noreferrer" aria-label={`Watch on ${name} (opens in a new tab)`}
                className="group relative overflow-hidden card card-hover p-4 flex flex-col gap-4 hover:-translate-y-0.5 transition-transform">
                <span className="pointer-events-none absolute -top-12 -right-12 w-32 h-32 rounded-full blur-2xl opacity-15 group-hover:opacity-35 transition-opacity" style={{ background: color }} />
                <span className="relative w-11 h-11 rounded-xl flex items-center justify-center" style={{ background: `${color}1F`, color }}>
                  <Icon className="w-6 h-6" />
                </span>
                <div className="relative flex-1">
                  <p className="font-semibold text-sm">{name}</p>
                  <p className="text-[11px] text-cinema-muted leading-snug mt-0.5">{tagline}</p>
                </div>
                <span className="relative inline-flex items-center gap-1 text-[12px] font-semibold" style={{ color }}>
                  Watch now <ArrowUpRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </span>
              </a>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

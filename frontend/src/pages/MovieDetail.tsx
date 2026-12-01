import { useState, useMemo } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Star, Clock, Calendar, Film, Play, ChevronLeft, Heart, Ticket, MapPin, Languages, Monitor, Clapperboard, User } from '../components/ui/icons';
import { movieService, showService } from '../services';
import { useAuthContext } from '../context/AuthContext';
import { useUIStore } from '../store';
import PosterCard from '../components/Movies/PosterCard';
import { posterFallback, ratingOf } from '../utils/movie';
import { asObj, type BookingDraft, type Show, type Theater } from '../types';

const theaterOf = (show: Show) => asObj<Theater>(show.theaterId);
const dayKey = (iso: string) => new Date(iso).toDateString();
const formatRuntime = (min?: number) => (min ? `${Math.floor(min / 60)}h ${min % 60}m` : null);
const timeOf = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

export default function MovieDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isSignedIn, updateUser } = useAuthContext();
  const { selectedCity, setSelectedCity, setCityPickerOpen } = useUIStore();

  const { data: movie, isLoading: movieLoading } = useQuery({
    queryKey: ['movie', id],
    queryFn: () => movieService.getById(id!).then(r => r.data.data),
    enabled: !!id,
  });
  const { data: shows = [], isLoading: showsLoading } = useQuery({
    queryKey: ['movieShows', id],
    queryFn: () => showService.getAll({ movieId: id }).then(r => r.data.data),
    enabled: !!id,
  });
  const { data: recommendRes } = useQuery({
    queryKey: ['movies', 'recommend'],
    queryFn: () => movieService.getAll({ limit: 12 }).then(r => r.data.data),
    enabled: !!movie,
  });
  const recommended = (recommendRes || []).filter(m => m._id !== id && !m.isComingSoon).slice(0, 6);

  // Shows in the selected city, grouped by day
  const cityShows = useMemo(() => shows.filter(s => {
    const city = theaterOf(s)?.city;
    return !city || city.toLowerCase() === selectedCity.toLowerCase();
  }), [shows, selectedCity]);
  const days = useMemo(() => [...new Set(cityShows.map(s => dayKey(s.showTime)))], [cityShows]);
  // Other cities showing this movie, busiest first (offered when this city has none)
  const otherCities = useMemo(() => {
    const counts = new Map<string, number>();
    shows.forEach(s => {
      const city = theaterOf(s)?.city;
      if (city && city.toLowerCase() !== selectedCity.toLowerCase()) counts.set(city, (counts.get(city) ?? 0) + 1);
    });
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([city]) => city);
  }, [shows, selectedCity]);

  // Filters reset whenever the movie or city changes
  const filterKey = `${id}|${selectedCity}`;
  const [filter, setFilter] = useState({ key: filterKey, day: '', lang: 'All' });
  const current = filter.key === filterKey ? filter : { key: filterKey, day: '', lang: 'All' };
  const activeDay = days.includes(current.day) ? current.day : days[0] ?? '';
  const languages = useMemo(() => [...new Set(cityShows.map(s => s.language).filter(Boolean))], [cityShows]);
  const setDay = (day: string) => setFilter({ ...current, day });
  const setLang = (lang: string) => setFilter({ ...current, day: activeDay, lang });

  const theatersForDay = useMemo(() => {
    const groups = new Map<string, { theater?: Theater; shows: Show[] }>();
    cityShows
      .filter(s => dayKey(s.showTime) === activeDay && (current.lang === 'All' || s.language === current.lang))
      .sort((a, b) => a.showTime.localeCompare(b.showTime))
      .forEach(s => {
        const t = theaterOf(s);
        const key = t?._id ?? String(s.theaterId);
        if (!groups.has(key)) groups.set(key, { theater: t, shows: [] });
        groups.get(key)!.shows.push(s);
      });
    return [...groups.values()];
  }, [cityShows, activeDay, current.lang]);

  if (movieLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 grid md:grid-cols-[280px_1fr] gap-10" aria-busy="true">
        <div className="aspect-[2/3] rounded-2xl shimmer" />
        <div className="space-y-4"><div className="h-10 w-2/3 rounded shimmer" /><div className="h-4 w-1/2 rounded shimmer" /><div className="h-32 rounded-2xl shimmer" /></div>
      </div>
    );
  }

  if (!movie) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-4">
        <Film className="w-12 h-12 text-cinema-muted" />
        <h1 className="text-3xl font-bold mt-5">Movie not found</h1>
        <p className="text-cinema-muted mt-2">It may have been removed or the link is wrong.</p>
        <Link to="/movies" className="btn-primary mt-8">Browse movies</Link>
      </div>
    );
  }

  const rating = ratingOf(movie);
  const cast = movie.castDetails?.length
    ? movie.castDetails
    : (movie.cast ?? []).map(name => ({ name, character: '', profileUrl: '' }));
  const isFavorite = !!user?.favoriteMovies?.some(m => m.id === movie._id);

  const toggleFavorite = () => {
    if (!isSignedIn || !user) { toast.error('Sign in to save favourites'); return; }
    const favs = user.favoriteMovies || [];
    updateUser({
      favoriteMovies: isFavorite
        ? favs.filter(m => m.id !== movie._id)
        : [...favs, { id: movie._id, title: movie.title, poster: movie.posterUrl, genre: movie.genre?.join(', ') }],
    }).then(() => toast.success(isFavorite ? 'Removed from favourites' : 'Added to favourites'))
      .catch(() => toast.error('Could not update favourites'));
  };

  const toggleActor = (name: string) => {
    if (!isSignedIn || !user) { toast.error('Sign in to save favourites'); return; }
    const favs = user.favoriteActors || [];
    const liked = favs.some(a => a.name === name);
    updateUser({ favoriteActors: liked ? favs.filter(a => a.name !== name) : [...favs, { name }] })
      .catch(() => toast.error('Could not update favourites'));
  };

  const book = (show: Show) => {
    const draft: Omit<BookingDraft, 'selectedSeats' | 'total'> = {
      movie: { _id: movie._id, title: movie.title, posterUrl: movie.posterUrl, genre: movie.genre, duration: movie.duration },
      show: {
        _id: show._id, showTime: show.showTime, format: show.format, language: show.language,
        theaterId: { name: theaterOf(show)?.name, city: theaterOf(show)?.city }, pricing: show.pricing,
      },
    };
    sessionStorage.setItem('cineflow_booking', JSON.stringify(draft));
    const target = `/booking/${show._id}`;
    navigate(isSignedIn ? target : `/login?next=${encodeURIComponent(target)}`);
  };

  const meta = [
    { Icon: Clock, text: formatRuntime(movie.duration) },
    { Icon: Calendar, text: movie.releaseDate ? new Date(movie.releaseDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : null },
    { Icon: Languages, text: movie.language?.join(', ') },
    { Icon: Monitor, text: movie.format?.join(', ') },
  ].filter(m => m.text);

  return (
    <div>
      {/* Backdrop */}
      <div className="relative">
        <div className="absolute inset-x-0 top-0 h-[520px] overflow-hidden" aria-hidden="true">
          {movie.backdropUrl
            ? <img src={movie.backdropUrl} alt="" className="w-full h-full object-cover opacity-40" />
            : <img src={movie.posterUrl} alt="" className="w-full h-full object-cover blur-3xl scale-125 opacity-30" />}
          <div className="absolute inset-0 bg-gradient-to-b from-cinema-black/30 via-cinema-black/75 to-cinema-black" />
          <div className="absolute inset-0 bg-gradient-to-r from-cinema-black/80 to-transparent" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-8">
          <Link to="/movies" className="btn-ghost btn-sm -ml-3"><ChevronLeft className="w-4 h-4" /> All movies</Link>

          <div className="grid md:grid-cols-[280px_1fr] gap-8 lg:gap-12 mt-6">
            <motion.img initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
              src={movie.posterUrl || posterFallback(movie.title)} alt={`${movie.title} poster`}
              onError={e => { e.currentTarget.src = posterFallback(movie.title); }}
              className="w-48 md:w-full aspect-[2/3] object-cover rounded-2xl border border-white/10 shadow-pop" />

            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
              <div className="flex flex-wrap items-center gap-2 mb-4">
                {movie.certificate && <span className="badge border border-cinema-border text-cinema-off-white">{movie.certificate}</span>}
                {movie.genre?.map(g => <span key={g} className="badge bg-cinema-card text-cinema-muted">{g}</span>)}
                {movie.isComingSoon && <span className="badge bg-amber-400 text-black">Coming soon</span>}
              </div>
              <h1 className="text-4xl lg:text-5xl font-bold leading-[1.05] text-balance">{movie.title}</h1>
              {movie.tagline && <p className="mt-3 text-lg text-cinema-muted italic">{movie.tagline}</p>}

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-5 text-sm text-cinema-muted">
                {rating && (
                  <span className="flex items-center gap-1.5 text-cinema-off-white font-semibold">
                    <Star className="w-4 h-4 text-amber-400" /> {rating}/10
                    {!!movie.totalReviews && <span className="font-normal text-cinema-muted">({movie.totalReviews.toLocaleString('en-IN')} ratings)</span>}
                  </span>
                )}
                {meta.map(({ Icon, text }) => <span key={text} className="flex items-center gap-1.5"><Icon className="w-4 h-4" /> {text}</span>)}
              </div>

              {movie.description && <p className="mt-6 max-w-2xl text-[15px] leading-relaxed text-cinema-muted">{movie.description}</p>}

              <div className="flex flex-wrap gap-3 mt-7">
                {!movie.isComingSoon && (
                  <a href="#showtimes" className="btn-primary btn-lg"><Ticket className="w-4 h-4" /> Book tickets</a>
                )}
                {movie.trailerUrl && (
                  <a href={movie.trailerUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary btn-lg"><Play className="w-4 h-4" /> Trailer</a>
                )}
                <button onClick={toggleFavorite} aria-pressed={isFavorite} className="btn-secondary btn-lg">
                  <Heart className={`w-4 h-4 ${isFavorite ? 'fill-cinema-red text-cinema-red' : ''}`} /> {isFavorite ? 'Saved' : 'Save'}
                </button>
              </div>

              {movie.director && (
                <p className="mt-6 text-sm"><span className="text-cinema-muted">Directed by</span> <span className="font-semibold">{movie.director}</span></p>
              )}
            </motion.div>
          </div>
        </div>
      </div>

      {/* Cast */}
      {cast.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 mt-14">
          <h2 className="text-2xl font-bold mb-5">Cast</h2>
          <ul className="flex gap-4 overflow-x-auto no-scrollbar pb-2">
            {cast.map(c => {
              const liked = !!user?.favoriteActors?.some(a => a.name === c.name);
              return (
                <li key={c.name} className="w-32 flex-shrink-0">
                  <div className="relative">
                    {c.profileUrl
                      ? <img src={c.profileUrl} alt="" loading="lazy" className="w-32 h-40 rounded-2xl object-cover bg-cinema-card border border-cinema-border" />
                      : <span className="w-32 h-40 rounded-2xl bg-cinema-card border border-cinema-border flex items-center justify-center text-cinema-muted"><User className="w-8 h-8" /></span>}
                    <button onClick={() => toggleActor(c.name)} aria-pressed={liked} aria-label={`${liked ? 'Unlike' : 'Like'} ${c.name}`}
                      className="absolute bottom-2 right-2 w-8 h-8 rounded-full bg-black/70 backdrop-blur flex items-center justify-center text-white hover:bg-black/90">
                      <Heart className={`w-4 h-4 ${liked ? 'fill-cinema-red text-cinema-red' : ''}`} />
                    </button>
                  </div>
                  <p className="text-sm font-semibold mt-2.5 truncate">{c.name}</p>
                  {c.character && <p className="text-xs text-cinema-muted truncate">{c.character}</p>}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Where to stream */}
      {!!movie.watchProviders?.length && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 mt-14">
          <h2 className="text-2xl font-bold mb-5">Where to watch at home</h2>
          <div className="flex flex-wrap gap-3">
            {movie.watchProviders.map(p => (
              <span key={p.name} className="card flex items-center gap-3 pl-2 pr-4 py-2">
                <img src={p.logoUrl} alt="" className="w-9 h-9 rounded-lg" />
                <span>
                  <span className="block text-sm font-semibold">{p.name}</span>
                  <span className="block text-xs text-cinema-muted capitalize">{p.type === 'stream' ? 'Streaming' : p.type}</span>
                </span>
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Showtimes */}
      <section id="showtimes" className="max-w-7xl mx-auto px-4 sm:px-6 mt-14 scroll-mt-24">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
          <div>
            <h2 className="text-2xl font-bold">Showtimes</h2>
            <p className="text-sm text-cinema-muted mt-1 flex items-center gap-1.5">
              <MapPin className="w-4 h-4" /> Cinemas in {selectedCity}
              <button onClick={() => setCityPickerOpen(true)} className="text-cinema-red-light font-medium hover:underline ml-1">Change</button>
            </p>
          </div>
          {languages.length > 1 && (
            <div className="flex gap-2" role="group" aria-label="Language">
              {['All', ...languages].map(l => (
                <button key={l} onClick={() => setLang(l)} aria-pressed={current.lang === l}
                  className={`chip ${current.lang === l ? 'chip-active' : ''}`}>{l === 'All' ? 'All languages' : l}</button>
              ))}
            </div>
          )}
        </div>

        {movie.isComingSoon ? (
          <div className="panel p-10 text-center">
            <Calendar className="w-10 h-10 mx-auto text-amber-400" />
            <p className="mt-4 font-semibold">Bookings open closer to release</p>
            {movie.releaseDate && <p className="text-sm text-cinema-muted mt-1">In cinemas from {new Date(movie.releaseDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}.</p>}
          </div>
        ) : showsLoading ? (
          <div className="space-y-3">{[0, 1, 2].map(i => <div key={i} className="h-24 rounded-2xl shimmer" />)}</div>
        ) : cityShows.length === 0 ? (
          <div className="panel p-10 text-center">
            <MapPin className="w-10 h-10 mx-auto text-cinema-muted" />
            <p className="mt-4 font-semibold">Not showing in {selectedCity} right now</p>
            {otherCities.length > 0 ? (
              <>
                <p className="text-sm text-cinema-muted mt-1">It's playing in these cities:</p>
                <div className="flex flex-wrap justify-center gap-2 mt-5">
                  {otherCities.map(city => (
                    <button key={city} onClick={() => setSelectedCity(city)} className="chip"><MapPin className="w-3.5 h-3.5" /> {city}</button>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-sm text-cinema-muted mt-1">No cinema has shows scheduled yet. Check back soon.</p>
            )}
          </div>
        ) : (
          <>
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 mb-5" role="tablist" aria-label="Show date">
              {days.map(d => {
                const date = new Date(d);
                const active = d === activeDay;
                return (
                  <button key={d} role="tab" aria-selected={active} onClick={() => setDay(d)}
                    className={`flex-shrink-0 w-16 h-[72px] rounded-2xl border flex flex-col items-center justify-center transition-colors ${
                      active ? 'bg-cinema-red border-cinema-red text-white' : 'bg-cinema-card border-cinema-border text-cinema-muted hover:text-cinema-off-white'}`}>
                    <span className="text-[11px] font-semibold uppercase">{date.toLocaleDateString('en-IN', { weekday: 'short' })}</span>
                    <span className="text-xl font-bold font-display leading-tight">{date.getDate()}</span>
                    <span className="text-[10px] uppercase">{date.toLocaleDateString('en-IN', { month: 'short' })}</span>
                  </button>
                );
              })}
            </div>

            {theatersForDay.length === 0 ? (
              <p className="panel p-8 text-center text-sm text-cinema-muted">No {current.lang} shows on this day.</p>
            ) : (
              <div className="space-y-3">
                {theatersForDay.map(({ theater, shows: list }) => (
                  <div key={theater?._id ?? list[0]._id} className="card p-5 flex flex-col lg:flex-row lg:items-center gap-4">
                    <div className="lg:w-72 flex-shrink-0">
                      <p className="font-semibold flex items-center gap-2"><Clapperboard className="w-4 h-4 text-cinema-muted" /> {theater?.name ?? 'Cinema'}</p>
                      {theater?.location && <p className="text-xs text-cinema-muted mt-1">{theater.location}</p>}
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                      {list.map(show => {
                        const soldOut = movie.isHouseFull || show.availableSeats === 0;
                        const fewLeft = !soldOut && show.availableSeats < 20;
                        return (
                          <button key={show._id} onClick={() => book(show)} disabled={soldOut}
                            className={`group min-w-[104px] h-14 px-3 rounded-xl border text-left transition-colors disabled:cursor-not-allowed ${
                              soldOut ? 'border-cinema-border opacity-50' : 'border-cinema-border hover:border-cinema-red hover:bg-cinema-red/5'}`}>
                            <span className="block text-sm font-semibold">{timeOf(show.showTime)}</span>
                            <span className={`block text-[11px] ${fewLeft ? 'text-amber-400' : 'text-cinema-muted'}`}>
                              {soldOut ? 'Sold out' : fewLeft ? `${show.availableSeats} left` : `${show.format} · ${show.language}`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <p className="lg:ml-auto text-xs text-cinema-muted whitespace-nowrap">
                      From ₹{Math.min(...list.map(s => s.pricing?.standard ?? 0))}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </section>

      {recommended.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 mt-16">
          <h2 className="text-2xl font-bold mb-5">You might also like</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-x-4 gap-y-8">
            {recommended.map(m => <PosterCard key={m._id} movie={m} />)}
          </div>
        </section>
      )}
    </div>
  );
}

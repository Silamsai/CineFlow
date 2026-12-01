import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { Search, X, ChevronLeft, ChevronRight, Film, Flame } from '../components/ui/icons';
import { movieService } from '../services';
import { LANGUAGES, GENRES, FORMATS } from '../data/mockMovies';
import PosterCard, { PosterCardSkeleton } from '../components/Movies/PosterCard';

const PAGE_SIZE = 18;
const SORTS = [
  { value: '-createdAt', label: 'Newest' },
  { value: '-averageRating', label: 'Top rated' },
  { value: '-totalReviews', label: 'Most popular' },
  { value: '-releaseDate', label: 'Release date' },
];

function SearchBox({ initial, onSearch }: { initial: string; onSearch: (q: string) => void }) {
  const [input, setInput] = useState(initial);
  const submit = (e: FormEvent) => { e.preventDefault(); onSearch(input.trim()); };
  return (
    <form onSubmit={submit} role="search" className="flex gap-2 w-full lg:w-[420px]">
      <div className="relative flex-1">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-cinema-muted" />
        <input type="search" value={input} onChange={e => setInput(e.target.value)} aria-label="Search movies"
          placeholder="Search by title, genre or description" className="input-field pl-10" />
      </div>
      <button type="submit" className="btn-primary">Search</button>
    </form>
  );
}

export default function Movies() {
  const [params, setParams] = useSearchParams();
  const search = params.get('search') || '';
  const language = params.get('language') || 'All';
  const genre = params.get('genre') || 'All';
  const format = params.get('format') || 'All';
  const sort = params.get('sort') === '-rating' ? '-averageRating' : params.get('sort') || '-createdAt';
  const trending = params.get('trending') === 'true';
  const page = Math.max(1, Number(params.get('page')) || 1);

  /** Update URL params; any filter change resets to page 1 */
  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v === null || v === '' || v === 'All') next.delete(k); else next.set(k, v);
    }
    if (!('page' in changes)) next.delete('page');
    setParams(next);
  };

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['movies', { search, language, genre, format, sort, trending, page }],
    queryFn: () => movieService.getAll({
      page, limit: PAGE_SIZE, sort,
      search: search || undefined,
      language: language === 'All' ? undefined : language,
      genre: genre === 'All' ? undefined : genre,
      format: format === 'All' ? undefined : format,
      trending: trending || undefined,
    }).then(r => r.data),
    placeholderData: keepPreviousData,
  });

  const movies = data?.data || [];
  const total = data?.total || 0;
  const pages = data?.pages || 1;
  const filtersActive = !!search || language !== 'All' || genre !== 'All' || format !== 'All' || trending;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-8">
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
        <div>
          <p className="eyebrow mb-2">Browse</p>
          <h1 className="text-4xl font-bold">Movies</h1>
          <p className="text-cinema-muted mt-2">Everything playing now, plus what's coming next.</p>
        </div>
        {/* Keyed by the URL value so it resets when the search changes elsewhere (e.g. the navbar) */}
        <SearchBox key={search} initial={search} onSearch={q => update({ search: q })} />
      </header>

      {/* Filters */}
      <div className="panel p-4 space-y-3 mb-6">
        <div className="flex gap-2 overflow-x-auto no-scrollbar" role="group" aria-label="Language">
          {LANGUAGES.map(l => (
            <button key={l} onClick={() => update({ language: l })} aria-pressed={language === l}
              className={`chip ${language === l ? 'chip-active' : ''}`}>{l === 'All' ? 'All languages' : l}</button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="sr-only" htmlFor="m-genre">Genre</label>
          <select id="m-genre" value={genre} onChange={e => update({ genre: e.target.value })} className="input-field h-10 w-auto">
            {GENRES.map(g => <option key={g} value={g}>{g === 'All' ? 'All genres' : g}</option>)}
          </select>
          <label className="sr-only" htmlFor="m-format">Format</label>
          <select id="m-format" value={format} onChange={e => update({ format: e.target.value })} className="input-field h-10 w-auto">
            {FORMATS.map(f => <option key={f} value={f}>{f === 'All' ? 'All formats' : f}</option>)}
          </select>
          <button onClick={() => update({ trending: trending ? null : 'true' })} aria-pressed={trending}
            className={`chip h-10 ${trending ? 'chip-active' : ''}`}><Flame className="w-4 h-4" /> Trending</button>
          <div className="ml-auto flex items-center gap-2">
            <label htmlFor="m-sort" className="text-sm text-cinema-muted">Sort by</label>
            <select id="m-sort" value={sort} onChange={e => update({ sort: e.target.value === '-createdAt' ? null : e.target.value })} className="input-field h-10 w-auto">
              {SORTS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between mb-5 min-h-8">
        <p className="text-sm text-cinema-muted" aria-live="polite">
          {isLoading ? 'Loading movies' : <><span className="text-cinema-off-white font-semibold">{total}</span> {total === 1 ? 'movie' : 'movies'}{search && <> for "<span className="text-cinema-off-white">{search}</span>"</>}</>}
        </p>
        {filtersActive && (
          <button onClick={() => setParams(new URLSearchParams())} className="btn-ghost btn-sm"><X className="w-4 h-4" /> Clear all</button>
        )}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-4 gap-y-8">
          {Array.from({ length: 12 }, (_, i) => <PosterCardSkeleton key={i} />)}
        </div>
      ) : movies.length === 0 ? (
        <div className="panel p-14 text-center">
          <Film className="w-10 h-10 mx-auto text-cinema-muted" />
          <p className="mt-4 font-semibold">No movies found</p>
          <p className="text-sm text-cinema-muted mt-1">Try another search or remove some filters.</p>
          {filtersActive && <button onClick={() => setParams(new URLSearchParams())} className="btn-secondary btn-sm mt-5">Clear filters</button>}
        </div>
      ) : (
        <div className={`grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-4 gap-y-8 transition-opacity ${isFetching ? 'opacity-60' : ''}`}>
          {movies.map(m => <PosterCard key={m._id} movie={m} />)}
        </div>
      )}

      {pages > 1 && (
        <nav className="flex items-center justify-center gap-2 mt-12" aria-label="Pagination">
          <button onClick={() => update({ page: String(page - 1) })} disabled={page === 1} className="icon-btn" aria-label="Previous page">
            <ChevronLeft className="w-4 h-4" />
          </button>
          {Array.from({ length: pages }, (_, i) => i + 1).map(n => (
            <button key={n} onClick={() => update({ page: String(n) })} aria-current={n === page ? 'page' : undefined}
              className={`w-10 h-10 rounded-xl text-sm font-semibold transition-colors ${n === page ? 'bg-cinema-red text-white' : 'border border-cinema-border text-cinema-muted hover:text-cinema-off-white'}`}>
              {n}
            </button>
          ))}
          <button onClick={() => update({ page: String(page + 1) })} disabled={page === pages} className="icon-btn" aria-label="Next page">
            <ChevronRight className="w-4 h-4" />
          </button>
        </nav>
      )}
    </div>
  );
}

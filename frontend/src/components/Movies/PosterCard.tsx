import { Link } from 'react-router-dom';
import { Star, Flame } from '../ui/icons';
import type { Movie } from '../../types';
import { posterFallback, ratingOf } from '../../utils/movie';

/** Standard movie poster card used across the app. */
export default function PosterCard({ movie }: { movie: Movie }) {
  const rating = ratingOf(movie);
  return (
    <Link to={`/movies/${movie._id}`} className="group block focus-visible:ring-offset-4 rounded-2xl">
      <div className="relative overflow-hidden rounded-2xl aspect-[2/3] bg-cinema-card border border-cinema-border">
        <img
          src={movie.posterUrl || posterFallback(movie.title)}
          alt=""
          loading="lazy"
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
          onError={e => { e.currentTarget.src = posterFallback(movie.title); }}
        />
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />

        <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
          {movie.isComingSoon && <span className="badge bg-amber-400 text-black">Coming soon</span>}
          {movie.isHouseFull && <span className="badge bg-black/75 text-white backdrop-blur">Sold out</span>}
          {movie.isHot && !movie.isComingSoon && (
            <span className="badge bg-cinema-red text-white"><Flame className="w-3 h-3" /> Trending</span>
          )}
          {movie.isNew && !movie.isComingSoon && <span className="badge bg-white text-black">New</span>}
        </div>

        {rating && (
          <span className="absolute top-2.5 right-2.5 badge bg-black/75 text-white backdrop-blur">
            <Star className="w-3 h-3 text-amber-400" /> {rating}
          </span>
        )}

        {!movie.isComingSoon && !movie.isHouseFull && (
          <span className="absolute inset-x-2.5 bottom-2.5 btn-primary btn-sm opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all">
            Book tickets
          </span>
        )}
      </div>

      <div className="mt-3 px-0.5">
        <h3 className="font-body font-semibold text-[15px] tracking-normal leading-snug truncate group-hover:text-cinema-red-light transition-colors">
          {movie.title}
        </h3>
        <p className="text-xs text-cinema-muted mt-1 truncate">
          {[movie.genre?.slice(0, 2).join(', '), movie.certificate, movie.language?.[0]].filter(Boolean).join(' · ')}
        </p>
      </div>
    </Link>
  );
}

export function PosterCardSkeleton() {
  return (
    <div aria-hidden="true">
      <div className="aspect-[2/3] rounded-2xl shimmer" />
      <div className="h-4 w-3/4 rounded shimmer mt-3" />
      <div className="h-3 w-1/2 rounded shimmer mt-2" />
    </div>
  );
}

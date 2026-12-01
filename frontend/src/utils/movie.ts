import type { Movie } from '../types';

/** Placeholder poster when an image is missing or fails to load */
export const posterFallback = (title: string, w = 300, h = 450) =>
  `https://placehold.co/${w}x${h}/17171b/a1a1aa?text=${encodeURIComponent(title)}`;

/** "8.5" style rating, or null when unrated */
export const ratingOf = (m: Movie) => (m.averageRating ? m.averageRating.toFixed(1) : null);

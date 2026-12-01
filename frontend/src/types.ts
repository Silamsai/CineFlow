// Shared domain types for the CineFlow frontend (mirror the API's JSON shapes).

export type SeatCategory = 'standard' | 'premium' | 'vip';
export interface Pricing { standard: number; premium: number; vip: number }

export interface Movie {
  _id: string;
  title: string;
  description?: string;
  genre: string[];
  director?: string;
  cast?: string[];
  duration?: number;
  releaseDate?: string;
  rating?: number;
  language: string[];
  format: string[];
  posterUrl?: string;
  bannerUrl?: string;
  trailerUrl?: string;
  isActive?: boolean;
  isFeatured?: boolean;
  isTrending?: boolean;
  isHot?: boolean;
  isNew?: boolean;
  isHouseFull?: boolean;
  isComingSoon?: boolean;
  totalReviews?: number;
  averageRating?: number;
  certificate?: string;
  country?: string;
  tags?: string[];
  /** Mock-data only */
  votes?: string;
  ottPlatforms?: string[];
  /** TMDB-synced extras */
  tmdbId?: number | null;
  backdropUrl?: string;
  tagline?: string;
  castDetails?: { name: string; character: string; profileUrl: string }[];
  watchProviders?: { name: string; logoUrl: string; type: 'stream' | 'rent' | 'buy' }[];
  createdAt?: string;
  updatedAt?: string;
}

export interface Screen {
  _id: string;
  name: string;
  totalSeats: number;
  rows: number;
  columns: number;
  seatLayout?: string[][];
  pricing: Pricing;
}

export interface Theater {
  _id: string;
  name: string;
  location?: string;
  city: string;
  state?: string;
  screens?: Screen[];
  amenities?: string[];
  isActive?: boolean;
  createdAt?: string;
}

export interface HeldSeat { seatNumber: string; userId: string; expiresAt: string }

/** A show; movieId/theaterId are objects when the API populated them */
export interface Show {
  _id: string;
  movieId: string | Movie;
  theaterId: string | Theater;
  screenId?: string;
  screenName?: string;
  showTime: string;
  endTime?: string;
  format: string;
  language: string;
  totalSeats: number;
  availableSeats: number;
  pricing: Pricing;
  seatStatus?: string[][];
  heldSeats?: HeldSeat[];
}

export interface BookedSeat { seatNumber: string; row: string; col: number; price: number; category?: SeatCategory }

export interface Booking {
  _id: string;
  userId: string | User | null;
  showId: string | Show | null;
  movieId: string | Movie | null;
  theaterId: string | Theater | null;
  seatsBooked: BookedSeat[];
  subtotal: number;
  convenienceFee: number;
  taxes: number;
  totalPrice: number;
  bookingStatus: 'pending' | 'confirmed' | 'cancelled' | 'expired';
  paymentStatus: 'pending' | 'completed' | 'failed' | 'refunded';
  qrCode?: string;
  bookingRef: string;
  showDate?: string;
  createdAt: string;
}

/** Booking as returned by list endpoints, with references populated */
export interface PopulatedBooking extends Omit<Booking, 'userId' | 'showId' | 'movieId' | 'theaterId'> {
  userId: User | null;
  showId: Show | null;
  movieId: Movie | null;
  theaterId: Theater | null;
}

export interface FavoriteMovie { id?: string; title?: string; poster?: string; genre?: string }
export interface FavoriteActor { name?: string; image?: string }

export interface User {
  _id: string;
  /** Some older stored sessions use `id` */
  id?: string;
  email: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  profileImage?: string;
  isAdmin?: boolean;
  isBlocked?: boolean;
  watchlist?: string[];
  savedTheaters?: string[];
  favoriteMovies?: FavoriteMovie[];
  favoriteActors?: FavoriteActor[];
  preferences?: Record<string, unknown>;
  createdAt?: string;
  /** Admin user list extras */
  bookingCount?: number;
  totalSpent?: number;
}

/** Seat selection handed from the Booking page to the Payment page (sessionStorage) */
export interface BookingDraft {
  movie: Pick<Movie, '_id' | 'title' | 'posterUrl' | 'genre' | 'duration'>;
  show: {
    _id: string;
    showTime: string;
    format: string;
    language: string;
    theaterId?: { name?: string; city?: string };
    theaterName?: string;
    pricing: Pricing;
  };
  /** Seat ids such as "A1" */
  selectedSeats: string[];
  total: number;
}

/** Booking saved in the browser after the (simulated) payment */
export interface LocalBooking extends BookingDraft {
  ref: string;
  user: { name: string; email?: string };
  paymentMethod: string;
  bookedAt: string;
}

/** Standard API envelopes */
export interface ApiResponse<T> { success: boolean; data: T; message?: string }
export interface ApiList<T> extends ApiResponse<T[]> { total: number; page?: number; pages?: number }

/** Populated reference → object, else undefined */
export const asObj = <T extends object>(v: string | T | null | undefined): T | undefined =>
  v && typeof v === 'object' ? v : undefined;

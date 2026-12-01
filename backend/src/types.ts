import type { Db } from './db/client';

/** Worker bindings: [vars] in wrangler.toml + secrets (wrangler secret put / .env locally) */
export interface Env {
  DATABASE_URL: string;
  JWT_SECRET: string;
  ENVIRONMENT?: string;
  FRONTEND_URL?: string;
  RAZORPAY_KEY_ID?: string;
  RAZORPAY_KEY_SECRET?: string;
  /** TMDB v3 API key (movie data sync) */
  TMDB_API_KEY?: string;
}

export interface AppEnv {
  Bindings: Env;
  Variables: { db: Db; user: PublicUser };
}

export type SeatCategory = 'standard' | 'premium' | 'vip';
export interface Pricing { standard: number; premium: number; vip: number }

export interface Timestamps { createdAt: Date; updatedAt: Date }

export interface User extends Timestamps {
  _id: string;
  email: string;
  password: string | null;
  googleId: string | null;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  profileImage: string | null;
  isAdmin: boolean;
  isBlocked: boolean;
  savedTheaters: string[];
  watchlist: string[];
  favoriteMovies: { id?: string; title?: string; poster?: string; genre?: string }[];
  favoriteActors: { name?: string; image?: string }[];
  preferences: Record<string, unknown>;
}
export type PublicUser = Omit<User, 'password'>;

export interface Movie extends Timestamps {
  _id: string;
  title: string;
  description: string;
  genre: string[];
  director: string;
  cast: string[];
  duration: number | null;
  releaseDate: Date | null;
  rating: number;
  language: string[];
  format: string[];
  posterUrl: string;
  bannerUrl: string;
  trailerUrl: string;
  isActive: boolean;
  isFeatured: boolean;
  isTrending: boolean;
  isHot: boolean;
  isNew: boolean;
  isHouseFull: boolean;
  isComingSoon: boolean;
  totalReviews: number;
  averageRating: number;
  certificate: string;
  country: string;
  tags: string[];
  tmdbId: number | null;
  backdropUrl: string;
  tagline: string;
  castDetails: CastMember[];
  watchProviders: WatchProvider[];
  popularity: number;
  syncedAt: Date | null;
}

export interface CastMember { name: string; character: string; profileUrl: string }
export interface WatchProvider { name: string; logoUrl: string; type: 'stream' | 'rent' | 'buy' }

export interface Screen {
  _id: string;
  name: string;
  totalSeats: number;
  rows: number;
  columns: number;
  seatLayout?: string[][];
  pricing: Pricing;
}

export interface Theater extends Timestamps {
  _id: string;
  name: string;
  location: string;
  city: string;
  state: string;
  pincode: string;
  latitude: number;
  longitude: number;
  screens: Screen[];
  amenities: string[];
  isActive: boolean;
}

export interface HeldSeat { seatNumber: string; userId: string; expiresAt: string | Date }

export interface Show extends Timestamps {
  _id: string;
  movieId: string;
  theaterId: string;
  screenId: string;
  screenName: string;
  showTime: Date;
  endTime: Date;
  format: string;
  language: string;
  totalSeats: number;
  availableSeats: number;
  pricing: Pricing;
  seatStatus: string[][];
  heldSeats: HeldSeat[];
  isActive: boolean;
}

export interface BookedSeat { seatNumber: string; row: string; col: number; price: number; category?: SeatCategory }

export interface Booking extends Timestamps {
  _id: string;
  userId: string | null;
  showId: string | null;
  movieId: string | null;
  theaterId: string | null;
  seatsBooked: BookedSeat[];
  subtotal: number;
  convenienceFee: number;
  taxes: number;
  totalPrice: number;
  bookingStatus: 'pending' | 'confirmed' | 'cancelled' | 'expired';
  paymentStatus: 'pending' | 'completed' | 'failed' | 'refunded';
  paymentId: string | null;
  qrCode: string;
  showDate: Date | null;
  expiresAt: Date | null;
  bookingRef: string;
}

export interface Payment extends Timestamps {
  _id: string;
  bookingId: string | null;
  userId: string | null;
  amount: number;
  currency: string;
  gateway: string;
  gatewayOrderId: string | null;
  gatewayPaymentId: string | null;
  paymentStatus: 'pending' | 'successful' | 'failed' | 'refunded' | 'partially_refunded';
}

export interface Review extends Timestamps {
  _id: string;
  movieId: string;
  userId: string;
  rating: number;
  reviewText: string;
}

/** Error with an HTTP status, thrown from handlers and rendered by app.onError */
export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

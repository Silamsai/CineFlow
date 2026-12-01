import api from './api';
import type { ApiList, ApiResponse, Booking, Movie, PopulatedBooking, Show, Theater, User } from '../types';

type Params = Record<string, string | number | boolean | undefined>;

export const movieService = {
  getAll: (params?: Params) => api.get<ApiList<Movie>>('/movies', { params }),
  getById: (id: string) => api.get<ApiResponse<Movie>>(`/movies/${id}`),
  getTrending: () => api.get<ApiResponse<Movie[]>>('/movies/trending'),
  search: (q: string) => api.get<ApiResponse<Movie[]>>('/movies/search', { params: { q } }),
  getReviews: (id: string) => api.get(`/movies/${id}/reviews`),
  addReview: (id: string, data: { rating: number; reviewText?: string }) => api.post(`/movies/${id}/reviews`, data),

  // Admin
  create: (data: Partial<Movie>) => api.post<ApiResponse<Movie>>('/movies/admin', data),
  update: (id: string, data: Partial<Movie>) => api.put<ApiResponse<Movie>>(`/movies/admin/${id}`, data),
  delete: (id: string) => api.delete(`/movies/admin/${id}`),
  syncTmdb: (hideDemo = false) => api.post<ApiResponse<{ fetched: number; upserted: number; nowShowing: number; comingSoon: number; failed: number }>>('/movies/admin/sync-tmdb', { hideDemo }),
};

export const theaterService = {
  getAll: (params?: Params) => api.get<ApiList<Theater>>('/theaters', { params }),
  getById: (id: string) => api.get<ApiResponse<Theater>>(`/theaters/${id}`),
  create: (data: object) => api.post<ApiResponse<Theater>>('/theaters', data),
  update: (id: string, data: object) => api.put<ApiResponse<Theater>>(`/theaters/${id}`, data),
  delete: (id: string) => api.delete(`/theaters/${id}`),
  addScreen: (id: string, data: object) => api.post<ApiResponse<Theater>>(`/theaters/${id}/screen`, data),
  /** Cities that have cinemas, with how many movies are playing in each */
  cities: () => api.get<ApiResponse<CityInfo[]>>('/theaters/cities'),
};

export interface CityInfo { city: string; theaters: number; movies: number }

export const showService = {
  getAll: (params?: Params) => api.get<ApiResponse<Show[]>>('/shows', { params }),
  getById: (id: string) => api.get<ApiResponse<Show>>(`/shows/${id}`),
  getSeats: (id: string) => api.get(`/shows/${id}/seats`),
  create: (data: object) => api.post<ApiResponse<Show>>('/shows', data),
  update: (id: string, data: object) => api.put<ApiResponse<Show>>(`/shows/${id}`, data),
  delete: (id: string) => api.delete(`/shows/${id}`),
};

export const bookingService = {
  create: (data: { showId: string; seatsBooked: Booking['seatsBooked'] }) => api.post<ApiResponse<Booking>>('/bookings', data),
  getMyBookings: () => api.get<ApiResponse<PopulatedBooking[]>>('/bookings/user/my-bookings'),
  getById: (id: string) => api.get<ApiResponse<PopulatedBooking>>(`/bookings/${id}`),
  cancel: (id: string, reason?: string) => api.put<ApiResponse<Booking>>(`/bookings/${id}/cancel`, { reason }),
  getAllAdmin: (params?: Params) => api.get<ApiList<PopulatedBooking>>('/bookings/admin/all', { params }),
  getStats: () => api.get('/bookings/admin/stats'),
};

export const paymentService = {
  initiate: (bookingId: string) => api.post('/payments/initiate', { bookingId }),
  verify: (data: Record<string, string>) => api.post('/payments/verify', data),
  getAllAdmin: (params?: Params) => api.get('/payments/admin/all', { params }),
  getStats: () => api.get('/payments/admin/stats'),
  refund: (id: string, data: { amount: number; reason?: string }) => api.post(`/payments/admin/${id}/refund`, data),
};

export const userService = {
  getProfile: () => api.get<ApiResponse<User>>('/users/me'),
  updateProfile: (data: Partial<User>) => api.put<ApiResponse<User>>('/users/me', data),
  addToWatchlist: (movieId: string) => api.post<ApiResponse<string[]>>(`/users/me/watchlist/${movieId}`),
  removeFromWatchlist: (movieId: string) => api.delete<ApiResponse<string[]>>(`/users/me/watchlist/${movieId}`),
  saveTheater: (theaterId: string) => api.post<ApiResponse<string[]>>(`/users/me/theaters/${theaterId}`),
  removeTheater: (theaterId: string) => api.delete<ApiResponse<string[]>>(`/users/me/theaters/${theaterId}`),
  getAllAdmin: (params?: Params) => api.get<ApiList<User>>('/users/admin/all', { params }),
  getDetailsAdmin: (id: string) => api.get(`/users/admin/${id}`),
  blockUser: (id: string) => api.put<ApiResponse<User>>(`/users/admin/${id}/block`),
  unblockUser: (id: string) => api.put<ApiResponse<User>>(`/users/admin/${id}/unblock`),
  deleteUser: (id: string) => api.delete(`/users/admin/${id}`),
};

export interface DashboardData {
  totalUsers: number;
  totalBookings: number;
  totalRevenue: number;
  recentBookings: PopulatedBooking[];
  topMovies: { _id: string; bookings: number; revenue: number; movie: Movie }[];
}
export interface DailyRevenue { _id: string; revenue: number; count: number }
export interface MovieStats { _id: string; bookings: number; revenue: number; seats: number; movie?: Movie }

export const adminService = {
  getDashboard: () => api.get<ApiResponse<DashboardData>>('/admin/analytics/dashboard'),
  getRevenue: (period: number) => api.get<ApiResponse<DailyRevenue[]>>('/admin/analytics/revenue', { params: { period } }),
  getUserAnalytics: () => api.get('/admin/analytics/users'),
  getMovieAnalytics: () => api.get<ApiResponse<MovieStats[]>>('/admin/analytics/movies'),
};

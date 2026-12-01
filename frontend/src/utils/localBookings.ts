import type { BookingDraft, LocalBooking, User } from '../types';

// Bookings made through the (simulated) payment flow are kept in the browser, per user.
const key = (user: User | null) => `cineflow_bookings_${user?._id ?? user?.id ?? 'guest'}`;

export const loadLocalBookings = (user: User | null): LocalBooking[] => {
  try {
    return JSON.parse(localStorage.getItem(key(user)) || '[]') as LocalBooking[];
  } catch {
    return [];
  }
};

export const addLocalBooking = (user: User | null, booking: LocalBooking) => {
  localStorage.setItem(key(user), JSON.stringify([booking, ...loadLocalBookings(user)]));
};

/** Theater name for a booked show (older saved bookings used `theaterName`) */
export const showTheater = (show: BookingDraft['show'] | undefined) => show?.theaterId?.name || show?.theaterName || '';

/** e.g. "Tue, 1 Dec, 06:00 pm" */
export const showWhen = (show: BookingDraft['show'] | undefined) =>
  show?.showTime && !Number.isNaN(Date.parse(show.showTime))
    ? new Date(show.showTime).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    : show?.showTime || '';

/** Read a JSON value from sessionStorage (null if missing or invalid) */
export const readSession = <T>(name: string): T | null => {
  try {
    return JSON.parse(sessionStorage.getItem(name) || 'null') as T | null;
  } catch {
    return null;
  }
};

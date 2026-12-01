import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CircleCheck, Ticket, Film, Mail } from '../components/ui/icons';
import Steps from '../components/Booking/Steps';
import TicketCard from '../components/Booking/TicketCard';
import type { LocalBooking } from '../types';
import { readSession } from '../utils/localBookings';

export default function BookingConfirmation() {
  const booking = readSession<LocalBooking>('cineflow_confirmation');

  if (!booking) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-4">
        <Ticket className="w-12 h-12 text-cinema-muted" />
        <h1 className="text-2xl font-bold mt-5">No booking to show</h1>
        <p className="text-cinema-muted mt-2">Your tickets are always available under My tickets.</p>
        <div className="flex gap-3 mt-8">
          <Link to="/my-bookings" className="btn-secondary">My tickets</Link>
          <Link to="/movies" className="btn-primary">Browse movies</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-8">
      <div className="flex justify-end"><Steps current={2} /></div>

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="text-center mt-8">
        <span className="w-14 h-14 rounded-2xl bg-emerald-500/15 text-emerald-400 inline-flex items-center justify-center">
          <CircleCheck className="w-7 h-7" />
        </span>
        <h1 className="text-3xl sm:text-4xl font-bold mt-5">You're all set</h1>
        <p className="text-cinema-muted mt-2 flex items-center justify-center gap-1.5">
          <Mail className="w-4 h-4" /> Ticket sent to {booking.user.email || 'your email'}
        </p>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="mt-10">
        <TicketCard booking={booking} />
      </motion.div>

      <p className="text-sm text-cinema-muted text-center mt-5">Show the QR code at the cinema entrance. Arrive 15 minutes early for security checks.</p>

      <div className="grid sm:grid-cols-2 gap-3 mt-8">
        <Link to="/my-bookings" className="btn-secondary btn-lg"><Ticket className="w-4 h-4" /> View my tickets</Link>
        <Link to="/movies" className="btn-primary btn-lg"><Film className="w-4 h-4" /> Book another movie</Link>
      </div>
    </div>
  );
}

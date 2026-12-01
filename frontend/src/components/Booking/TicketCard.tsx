import { QRCodeSVG } from 'qrcode.react';
import { Clapperboard, Clock, Armchair, Monitor } from '../ui/icons';
import { LogoMark } from '../Common/Logo';
import { posterFallback } from '../../utils/movie';
import type { LocalBooking } from '../../types';
import { showTheater, showWhen } from '../../utils/localBookings';

/** A printable-looking e-ticket: details on the left, QR stub on the right. */
export default function TicketCard({ booking, compact = false }: { booking: LocalBooking; compact?: boolean }) {
  const { ref, movie, show, selectedSeats, total } = booking;
  const rows = [
    { Icon: Clapperboard, label: 'Cinema', value: showTheater(show) || 'Cinema' },
    { Icon: Clock, label: 'Showtime', value: showWhen(show) },
    { Icon: Armchair, label: `${selectedSeats.length} ${selectedSeats.length === 1 ? 'seat' : 'seats'}`, value: [...selectedSeats].sort().join(', ') },
    { Icon: Monitor, label: 'Format', value: [show.format, show.language].filter(Boolean).join(' · ') },
  ];

  return (
    <article className="relative flex flex-col sm:flex-row rounded-3xl bg-cinema-card border border-cinema-border overflow-hidden" aria-label={`Ticket ${ref}`}>
      <div className="flex-1 p-5 sm:p-6 flex gap-5 min-w-0">
        {!compact && (
          <img src={movie.posterUrl || posterFallback(movie.title, 112, 168)} alt="" onError={e => { e.currentTarget.src = posterFallback(movie.title, 112, 168); }}
            className="hidden sm:block w-28 aspect-[2/3] rounded-xl object-cover flex-shrink-0" />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-xs text-cinema-muted"><LogoMark size={16} /> CineFlow e-ticket</div>
          <h2 className="text-xl sm:text-2xl font-bold mt-2 truncate">{movie.title}</h2>
          <dl className="grid grid-cols-2 gap-x-5 gap-y-3 mt-4">
            {rows.map(({ Icon, label, value }) => (
              <div key={label} className="min-w-0">
                <dt className="text-[11px] uppercase tracking-wider text-cinema-muted flex items-center gap-1.5"><Icon className="w-3.5 h-3.5" /> {label}</dt>
                <dd className="text-sm font-semibold mt-0.5 truncate">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {/* Perforation */}
      <div className="relative sm:w-px h-px sm:h-auto border-t-2 sm:border-t-0 sm:border-l-2 border-dashed border-cinema-border mx-5 sm:mx-0 sm:my-5" aria-hidden="true">
        <span className="absolute -left-8 -top-3 sm:-top-8 sm:-left-3 w-6 h-6 rounded-full bg-cinema-black" />
        <span className="absolute -right-8 -top-3 sm:top-auto sm:-bottom-8 sm:-left-3 w-6 h-6 rounded-full bg-cinema-black" />
      </div>

      <div className="p-5 sm:p-6 sm:w-52 flex sm:flex-col items-center justify-between sm:justify-center gap-4 text-center">
        <div className="p-2.5 bg-white rounded-xl"><QRCodeSVG value={ref} size={compact ? 88 : 112} /></div>
        <div className="text-left sm:text-center">
          <p className="text-[11px] uppercase tracking-wider text-cinema-muted">Booking ID</p>
          <p className="font-mono font-bold tracking-wider">{ref}</p>
          <p className="text-sm text-cinema-muted mt-1">₹{total.toLocaleString('en-IN')} paid</p>
        </div>
      </div>
    </article>
  );
}

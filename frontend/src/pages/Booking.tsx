import { useState, useMemo } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, Info, Ticket, Clapperboard, Clock, X } from '../components/ui/icons';
import { showService } from '../services';
import Steps from '../components/Booking/Steps';
import { asObj, type BookingDraft, type Movie, type SeatCategory, type Theater } from '../types';

const ROWS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
const COLS = 12;
const AISLE_AFTER = 6;
const MAX_SEATS = 10;

const TIERS: { id: SeatCategory; label: string; rows: string[]; ring: string }[] = [
  { id: 'vip', label: 'Recliner', rows: ['A', 'B'], ring: 'border-amber-400/60' },
  { id: 'premium', label: 'Premium', rows: ['C', 'D', 'E'], ring: 'border-sky-400/60' },
  { id: 'standard', label: 'Classic', rows: ['F', 'G', 'H', 'I', 'J'], ring: 'border-cinema-muted/50' },
];
const tierOf = (row: string) => TIERS.find(t => t.rows.includes(row))!;

export default function Booking() {
  const { showId } = useParams();
  const navigate = useNavigate();
  const [selected, setSelected] = useState<string[]>([]);

  const { data: show, isLoading } = useQuery({
    queryKey: ['show', showId],
    queryFn: () => showService.getById(showId!).then(r => r.data.data),
    enabled: !!showId,
  });
  const movie = asObj<Movie>(show?.movieId);
  const theater = asObj<Theater>(show?.theaterId);

  const statusOf = (seat: string) => {
    const r = ROWS.indexOf(seat[0]);
    const c = parseInt(seat.slice(1), 10) - 1;
    return show?.seatStatus?.[r]?.[c] || 'available';
  };

  const toggle = (seat: string) => {
    if (statusOf(seat) !== 'available') return;
    setSelected(prev => prev.includes(seat) ? prev.filter(s => s !== seat) : prev.length >= MAX_SEATS ? prev : [...prev, seat]);
  };

  const total = useMemo(
    () => selected.reduce((sum, seat) => sum + (show?.pricing?.[tierOf(seat[0]).id] || 0), 0),
    [selected, show],
  );

  const proceed = () => {
    if (!selected.length || !show || !movie) return;
    const draft: BookingDraft = {
      movie: { _id: movie._id, title: movie.title, posterUrl: movie.posterUrl, genre: movie.genre, duration: movie.duration },
      show: {
        _id: show._id, showTime: show.showTime, format: show.format, language: show.language,
        theaterId: { name: theater?.name, city: theater?.city }, pricing: show.pricing,
      },
      selectedSeats: selected,
      total,
    };
    sessionStorage.setItem('cineflow_booking', JSON.stringify(draft));
    navigate(`/payment/${show._id}`);
  };

  if (isLoading) {
    return <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-10" aria-busy="true"><div className="h-16 w-1/2 rounded shimmer" /><div className="h-[420px] rounded-3xl shimmer mt-8" /></div>;
  }

  if (!show || !movie) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-4">
        <Clapperboard className="w-12 h-12 text-cinema-muted" />
        <h1 className="text-2xl font-bold mt-5">This show isn't available</h1>
        <p className="text-cinema-muted mt-2">It may have ended or the link has expired.</p>
        <Link to="/movies" className="btn-primary mt-8">Browse movies</Link>
      </div>
    );
  }

  const when = new Date(show.showTime).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-8 pb-28">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button onClick={() => navigate(-1)} className="btn-ghost btn-sm -ml-3"><ChevronLeft className="w-4 h-4" /> Back</button>
        <Steps current={0} />
      </div>

      <header className="mt-6">
        <h1 className="text-3xl font-bold">{movie.title}</h1>
        <p className="text-sm text-cinema-muted mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="flex items-center gap-1.5"><Clapperboard className="w-4 h-4" /> {theater?.name}</span>
          <span className="flex items-center gap-1.5"><Clock className="w-4 h-4" /> {when}</span>
          <span>{show.format} · {show.language}</span>
        </p>
      </header>

      <div className="panel mt-8 p-5 sm:p-8">
        {/* Screen */}
        <div className="mx-auto max-w-xl text-center mb-10" aria-hidden="true">
          <div className="h-2 rounded-[50%] bg-gradient-to-r from-transparent via-cinema-off-white/60 to-transparent" />
          <p className="text-[11px] uppercase tracking-[0.3em] text-cinema-muted mt-3">Screen</p>
        </div>

        <div className="overflow-x-auto no-scrollbar">
          <div className="min-w-[560px] w-fit mx-auto space-y-6">
            {TIERS.map(tier => (
              <div key={tier.id}>
                <p className="text-xs text-cinema-muted mb-2.5 text-center">
                  <span className="font-semibold text-cinema-off-white">{tier.label}</span> · ₹{show.pricing?.[tier.id] ?? 0}
                </p>
                <div className="space-y-2">
                  {tier.rows.map(row => (
                    <div key={row} className="flex items-center gap-3">
                      <span className="w-5 text-xs text-cinema-muted text-center font-semibold">{row}</span>
                      <div className="flex gap-1.5">
                        {Array.from({ length: COLS }, (_, i) => {
                          const seat = `${row}${i + 1}`;
                          const status = statusOf(seat);
                          const taken = status !== 'available';
                          const isSel = selected.includes(seat);
                          return (
                            <button key={seat} onClick={() => toggle(seat)} disabled={taken}
                              aria-pressed={isSel} aria-label={`Seat ${seat}, ${tier.label}${taken ? ', unavailable' : ''}`}
                              className={`seat ${i === AISLE_AFTER ? 'ml-5' : ''} ${
                                taken ? 'seat-booked' : isSel ? 'seat-selected' : `seat-available ${tier.ring}`}`}>
                              {taken ? <X className="w-3 h-3 text-cinema-muted/60" /> : i + 1}
                            </button>
                          );
                        })}
                      </div>
                      <span className="w-5 text-xs text-cinema-muted text-center font-semibold">{row}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 mt-10 text-xs text-cinema-muted">
          <span className="flex items-center gap-2"><span className="seat seat-available w-5 h-4" /> Available</span>
          <span className="flex items-center gap-2"><span className="seat seat-selected w-5 h-4" /> Selected</span>
          <span className="flex items-center gap-2"><span className="seat seat-booked w-5 h-4" /> Taken</span>
          {TIERS.map(t => <span key={t.id} className="flex items-center gap-2"><span className={`seat seat-available w-5 h-4 ${t.ring}`} /> {t.label}</span>)}
        </div>
      </div>

      {/* Summary bar */}
      <div className="fixed bottom-0 inset-x-0 z-40 bg-cinema-dark/95 backdrop-blur-xl border-t border-cinema-border">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="min-w-0" aria-live="polite">
            {selected.length ? (
              <>
                <p className="text-sm font-semibold">{selected.length} {selected.length === 1 ? 'seat' : 'seats'} · <span className="text-cinema-red-light">₹{total.toLocaleString('en-IN')}</span></p>
                <p className="text-xs text-cinema-muted truncate">{[...selected].sort().join(', ')}</p>
              </>
            ) : (
              <p className="text-sm text-cinema-muted flex items-center gap-2"><Info className="w-4 h-4" /> Pick up to {MAX_SEATS} seats</p>
            )}
          </div>
          <button onClick={proceed} disabled={!selected.length} className="btn-primary btn-lg flex-shrink-0">
            <Ticket className="w-4 h-4" /> Continue
          </button>
        </div>
      </div>
    </div>
  );
}

import { useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ChevronLeft, Info, Loader2, Ticket } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { showService } from '../services';
import LiquidButton from '../components/Effects/LiquidButton';
import { asObj, type BookingDraft, type Movie, type SeatCategory, type Theater } from '../types';

const ROWS = ['A','B','C','D','E','F','G','H','I','J'];
const COLS = 12;

function getSeatTier(row: string): SeatCategory {
  if (['A','B'].includes(row)) return 'vip';
  if (['C','D','E'].includes(row)) return 'premium';
  return 'standard';
}

const TIER_COLORS = {
  vip: { base: 'bg-purple-900/40 border-purple-500/50 text-purple-300', selected: 'bg-purple-500 border-purple-400 text-white', label: 'VIP' },
  premium: { base: 'bg-blue-900/40 border-blue-500/50 text-blue-300', selected: 'bg-blue-500 border-blue-400 text-white', label: 'Premium' },
  standard: { base: 'bg-cinema-card border-green-500/40 text-green-400', selected: 'bg-green-500 border-green-400 text-white', label: 'Standard' },
};

export default function Booking() {
  const { showId } = useParams();
  const navigate = useNavigate();
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);

  const { data: showRes, isLoading } = useQuery({
    queryKey: ['show', showId],
    queryFn: () => showService.getById(showId!),
    enabled: !!showId,
  });

  const foundShow = showRes?.data?.data;
  const foundMovie = asObj<Movie>(foundShow?.movieId);
  const foundTheater = asObj<Theater>(foundShow?.theaterId);

  const getSeatStatus = (seatId: string) => {
    if (!foundShow?.seatStatus) return 'available';
    const row = seatId[0];
    const colStr = seatId.substring(1);
    const rowIndex = ROWS.indexOf(row);
    const colIndex = parseInt(colStr) - 1;
    if (rowIndex === -1 || colIndex < 0 || !foundShow.seatStatus[rowIndex]) return 'available';
    return foundShow.seatStatus[rowIndex][colIndex] || 'available';
  };

  const toggleSeat = (seatId: string) => {
    if (getSeatStatus(seatId) !== 'available') return;
    setSelectedSeats(prev =>
      prev.includes(seatId) ? prev.filter(s => s !== seatId) : prev.length >= 10 ? prev : [...prev, seatId]
    );
  };

  const total = useMemo(() => {
    if (!foundShow?.pricing) return 0;
    return selectedSeats.reduce((sum, seatId) => {
      const row = seatId[0];
      const tier = getSeatTier(row);
      return sum + (foundShow.pricing[tier] || 0);
    }, 0);
  }, [selectedSeats, foundShow]);

  const handleProceed = () => {
    if (!selectedSeats.length || !foundShow || !foundMovie) return;
    const draft: BookingDraft = {
      movie: {
        _id: foundMovie._id,
        title: foundMovie.title,
        posterUrl: foundMovie.posterUrl,
        genre: foundMovie.genre,
        duration: foundMovie.duration,
      },
      show: {
        _id: foundShow._id,
        showTime: foundShow.showTime,
        format: foundShow.format,
        language: foundShow.language,
        theaterId: {
          name: foundTheater?.name,
          city: foundTheater?.city,
        },
        pricing: foundShow.pricing,
      },
      selectedSeats,
      total,
    };
    sessionStorage.setItem('cineflow_booking', JSON.stringify(draft));
    navigate(`/payment/${foundShow._id}`);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-cinema-black pt-28 flex flex-col items-center justify-center text-cinema-muted">
        <Loader2 className="w-10 h-10 text-cinema-red animate-spin mb-4" />
        <p className="text-sm font-semibold tracking-wider uppercase">Loading Seat Layout...</p>
      </div>
    );
  }

  if (!foundShow || !foundMovie) {
    return (
      <div className="min-h-screen flex items-center justify-center text-center pt-20">
        <div>
          <p className="text-cinema-off-white text-xl mb-4">Show not found or session expired.</p>
          <button onClick={() => navigate('/movies')} className="btn-primary px-6 py-3">Browse Movies</button>
        </div>
      </div>
    );
  }

  const formattedTime = new Date(foundShow.showTime).toLocaleString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <main className="min-h-screen bg-cinema-black pt-14 pb-10 relative overflow-hidden">
      {/* Theater ambience background */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-0 left-0 right-0 h-32 bg-gradient-to-b from-cinema-red/5 to-transparent" />
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-cinema-red/3 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-cinema-red/3 rounded-full blur-3xl" />
        {/* Theater wall pattern */}
        <div className="absolute inset-0 opacity-[0.02]"
          style={{ backgroundImage: 'repeating-linear-gradient(90deg, transparent, transparent 40px, #E50914 40px, #E50914 41px), repeating-linear-gradient(0deg, transparent, transparent 40px, #E50914 40px, #E50914 41px)' }} />
      </div>

      <div className="max-w-5xl mx-auto px-4 py-6 relative z-10">
        {/* Curtain top decoration */}
        <div className="relative h-12 mb-6 overflow-hidden rounded-t-2xl">
          <div className="absolute inset-0 bg-gradient-to-r from-cinema-red/80 via-cinema-red to-cinema-red/80" />
          <div className="absolute bottom-0 left-0 right-0 h-3 bg-gradient-to-b from-transparent to-black/30" />
          <div className="absolute inset-0 flex items-center justify-center">
            {Array.from({ length: 20 }).map((_, i) => (
              <div key={i}
                className="h-full w-8 bg-gradient-to-b from-black/10 to-transparent"
                style={{ margin: '0 -1px' }}
              />
            ))}
          </div>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-white/10 text-xs uppercase tracking-[0.3em] font-semibold">CineFlow</span>
          </div>
        </div>

        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <button onClick={() => navigate(-1)} className="p-2 rounded-lg border border-cinema-border text-cinema-muted hover:text-cinema-off-white hover:border-cinema-red transition-all">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="font-display text-2xl font-bold text-cinema-off-white">{foundMovie.title}</h1>
            <p className="text-cinema-muted text-sm">{foundTheater?.name} • {formattedTime} • {foundShow.format} • {foundShow.language}</p>
          </div>
        </div>

        {/* Screen with curtain effect */}
        <div className="text-center mb-8">
          <div className="relative">
            {/* Curtain drapes sides */}
            <div className="absolute -left-4 top-0 bottom-0 w-8 bg-gradient-to-r from-cinema-red/40 to-transparent rounded-l-full" />
            <div className="absolute -right-4 top-0 bottom-0 w-8 bg-gradient-to-l from-cinema-red/40 to-transparent rounded-r-full" />
            {/* Screen glow */}
            <div className="w-3/4 mx-auto h-1 bg-gradient-to-r from-transparent via-cinema-red/80 to-transparent rounded-full mb-1 shadow-[0_0_20px_rgba(229,9,20,0.3)]" />
            <div className="w-2/3 mx-auto h-0.5 bg-gradient-to-r from-transparent via-cinema-red/40 to-transparent rounded-full mb-1" />
          </div>
          <p className="text-cinema-muted text-xs uppercase tracking-widest mt-2">Screen this way</p>
        </div>

        {/* Seat Map */}
        <div className="overflow-x-auto">
          <div className="min-w-[580px] space-y-2 mb-6">
            {ROWS.map(row => {
              const tier = getSeatTier(row);
              return (
                <div key={row} className="flex items-center gap-2">
                  <span className="text-cinema-muted text-xs w-6 text-center font-mono">{row}</span>
                  <div className="flex gap-1.5 flex-1 justify-center">
                    {Array.from({ length: COLS }, (_, i) => {
                      const seatId = `${row}${i + 1}`;
                      const status = getSeatStatus(seatId);
                      const isBooked = status === 'booked' || status === 'held' || status === 'blocked';
                      const isSelected = selectedSeats.includes(seatId);
                      return (
                        <button key={seatId}
                          onClick={() => toggleSeat(seatId)}
                          disabled={isBooked}
                          title={seatId}
                          className={`w-8 h-7 rounded-t-lg text-[10px] font-bold border transition-all duration-150 flex-shrink-0 ${
                            isBooked ? 'bg-cinema-border border-gray-700 text-gray-600 cursor-not-allowed' :
                            isSelected ? TIER_COLORS[tier].selected + ' scale-110' :
                            TIER_COLORS[tier].base + ' hover:scale-110'
                          }`}>
                          {i + 1}
                        </button>
                      );
                    })}
                  </div>
                  <span className="text-cinema-muted text-xs w-6 text-center font-mono">{row}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Legend + Pricing */}
        <div className="grid md:grid-cols-2 gap-4 mb-6">
          <div className="bg-cinema-dark border border-cinema-border rounded-xl p-4">
            <h3 className="text-cinema-muted text-xs font-semibold uppercase tracking-wider mb-3">Legend</h3>
            <div className="flex flex-wrap gap-3">
              <div className="flex items-center gap-2"><div className="w-6 h-5 rounded-t-md bg-cinema-card border border-green-500/40" /><span className="text-cinema-muted text-xs">Available</span></div>
              <div className="flex items-center gap-2"><div className="w-6 h-5 rounded-t-md bg-green-500" /><span className="text-cinema-muted text-xs">Selected</span></div>
              <div className="flex items-center gap-2"><div className="w-6 h-5 rounded-t-md bg-cinema-border" /><span className="text-cinema-muted text-xs">Booked / Held</span></div>
            </div>
            <div className="flex flex-wrap gap-3 mt-2">
              <div className="flex items-center gap-2"><div className="w-6 h-5 rounded-t-md bg-purple-900/40 border border-purple-500/50" /><span className="text-cinema-muted text-xs">VIP (A-B)</span></div>
              <div className="flex items-center gap-2"><div className="w-6 h-5 rounded-t-md bg-blue-900/40 border border-blue-500/50" /><span className="text-cinema-muted text-xs">Premium (C-E)</span></div>
              <div className="flex items-center gap-2"><div className="w-6 h-5 rounded-t-md bg-cinema-card border border-green-500/40" /><span className="text-cinema-muted text-xs">Standard (F-J)</span></div>
            </div>
          </div>
          <div className="bg-cinema-dark border border-cinema-border rounded-xl p-4">
            <h3 className="text-cinema-muted text-xs font-semibold uppercase tracking-wider mb-3">Pricing</h3>
            <div className="space-y-2">
              {Object.entries(foundShow.pricing).map(([tier, price]) => (
                <div key={tier} className="flex justify-between text-sm">
                  <span className="text-cinema-muted capitalize">{tier} (Rows {tier === 'vip' ? 'A-B' : tier === 'premium' ? 'C-E' : 'F-J'})</span>
                  <span className="text-cinema-off-white font-bold">₹{price}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Booking summary sticky bar */}
        <div className="sticky bottom-4 bg-cinema-dark border border-cinema-border rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-card">
          <div className="text-center sm:text-left">
            {selectedSeats.length > 0 ? (
              <>
                <p className="text-cinema-off-white font-semibold">{selectedSeats.length} seat{selectedSeats.length > 1 ? 's' : ''} selected</p>
                <p className="text-cinema-muted text-sm">{selectedSeats.join(', ')}</p>
              </>
            ) : (
              <p className="text-cinema-muted text-sm flex items-center justify-center sm:justify-start gap-1"><Info className="w-4 h-4" /> Select up to 10 seats</p>
            )}
          </div>
          <div className="flex items-center justify-between sm:justify-end gap-4 w-full sm:w-auto">
            {selectedSeats.length > 0 && (
              <div className="text-left sm:text-right">
                <p className="text-cinema-muted text-xs">Total</p>
                <p className="text-cinema-red font-bold text-xl">₹{total}</p>
              </div>
            )}
            <LiquidButton size="md" onClick={handleProceed} disabled={!selectedSeats.length} className="flex-1 sm:flex-initial">
              <Ticket className="w-4 h-4" /> Proceed to Pay
            </LiquidButton>
          </div>
        </div>
      </div>
    </main>
  );
}

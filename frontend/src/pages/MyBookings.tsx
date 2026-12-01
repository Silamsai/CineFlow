import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Ticket, Film } from '../components/ui/icons';
import { useAuthContext } from '../context/AuthContext';
import TicketCard from '../components/Booking/TicketCard';
import { loadLocalBookings } from '../utils/localBookings';

type Tab = 'upcoming' | 'past';

export default function MyBookings() {
  const { user } = useAuthContext();
  const [tab, setTab] = useState<Tab>('upcoming');
  // Captured once per mount so render stays pure
  const [now] = useState(() => Date.now());

  const bookings = loadLocalBookings(user);
  const isUpcoming = (iso: string) => !Number.isNaN(Date.parse(iso)) && Date.parse(iso) >= now;
  const upcoming = bookings.filter(b => isUpcoming(b.show.showTime)).sort((a, b) => a.show.showTime.localeCompare(b.show.showTime));
  const past = bookings.filter(b => !isUpcoming(b.show.showTime));
  const list = tab === 'upcoming' ? upcoming : past;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-2">Account</p>
          <h1 className="text-4xl font-bold">My tickets</h1>
        </div>
        <div className="inline-flex p-1 rounded-xl bg-cinema-card border border-cinema-border" role="tablist" aria-label="Tickets">
          {([['upcoming', `Upcoming (${upcoming.length})`], ['past', `Past (${past.length})`]] as [Tab, string][]).map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
              className={`h-9 px-4 rounded-lg text-sm font-medium transition-colors ${tab === id ? 'bg-cinema-off-white text-cinema-black' : 'text-cinema-muted hover:text-cinema-off-white'}`}>
              {label}
            </button>
          ))}
        </div>
      </header>

      {list.length === 0 ? (
        <div className="panel p-14 text-center mt-8">
          <Ticket className="w-10 h-10 mx-auto text-cinema-muted" />
          <p className="mt-4 font-semibold">{tab === 'upcoming' ? 'No upcoming shows' : 'No past tickets yet'}</p>
          <p className="text-sm text-cinema-muted mt-1">{tab === 'upcoming' ? 'Your next movie night is a few clicks away.' : 'Tickets for shows you have watched will appear here.'}</p>
          {tab === 'upcoming' && <Link to="/movies" className="btn-primary mt-6"><Film className="w-4 h-4" /> Browse movies</Link>}
        </div>
      ) : (
        <div className="space-y-4 mt-8">
          {list.map((b, i) => (
            <motion.div key={b.ref} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
              className={tab === 'past' ? 'opacity-70' : ''}>
              <TicketCard booking={b} compact={tab === 'past'} />
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}

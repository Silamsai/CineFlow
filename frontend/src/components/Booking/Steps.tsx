import { Check } from '../ui/icons';

const STEPS = ['Seats', 'Payment', 'Ticket'];

/** Booking progress: 0 = seats, 1 = payment, 2 = ticket */
export default function Steps({ current }: { current: 0 | 1 | 2 }) {
  return (
    <ol className="flex items-center gap-2 text-sm" aria-label="Booking progress">
      {STEPS.map((label, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li key={label} className="flex items-center gap-2" aria-current={active ? 'step' : undefined}>
            <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold ${
              done ? 'bg-cinema-red text-white' : active ? 'bg-cinema-off-white text-cinema-black' : 'bg-cinema-card border border-cinema-border text-cinema-muted'}`}>
              {done ? <Check className="w-3.5 h-3.5" /> : i + 1}
            </span>
            <span className={active ? 'font-semibold' : 'text-cinema-muted'}>{label}</span>
            {i < STEPS.length - 1 && <span className="w-6 sm:w-10 h-px bg-cinema-border mx-1" aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}

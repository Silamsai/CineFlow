import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { SiGooglepay, SiPhonepe, SiPaytm, SiVisa, SiMastercard, SiAmericanexpress } from 'react-icons/si';
import { FaAmazonPay } from 'react-icons/fa';
import { ChevronLeft, CreditCard, Smartphone, Building2, Wallet, ShieldCheck, Lock, LoaderCircle, Clapperboard, Clock, Armchair } from '../components/ui/icons';
import { useAuthContext } from '../context/AuthContext';
import Steps from '../components/Booking/Steps';
import { posterFallback } from '../utils/movie';
import type { BookingDraft, LocalBooking } from '../types';
import { addLocalBooking, readSession } from '../utils/localBookings';

type Method = 'upi' | 'card' | 'netbanking' | 'wallet';

const METHODS: { id: Method; label: string; Icon: typeof CreditCard }[] = [
  { id: 'upi', label: 'UPI', Icon: Smartphone },
  { id: 'card', label: 'Card', Icon: CreditCard },
  { id: 'netbanking', label: 'Net banking', Icon: Building2 },
  { id: 'wallet', label: 'Wallet', Icon: Wallet },
];
const BANKS = ['SBI', 'HDFC Bank', 'ICICI Bank', 'Axis Bank', 'Kotak Mahindra Bank', 'Punjab National Bank', 'Bank of Baroda'];
const WALLETS = [
  { name: 'Paytm', Icon: SiPaytm },
  { name: 'PhonePe', Icon: SiPhonepe },
  { name: 'Amazon Pay', Icon: FaAmazonPay },
];
const CONVENIENCE_RATE = 0.02;

const formatCard = (v: string) => v.replace(/\D/g, '').slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ');
const formatExpiry = (v: string) => v.replace(/\D/g, '').slice(0, 4).replace(/^(\d{2})(\d)/, '$1/$2');

export default function Payment() {
  const navigate = useNavigate();
  const { user } = useAuthContext();
  const [method, setMethod] = useState<Method>('upi');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [f, setF] = useState({ upiId: '', cardNumber: '', expiry: '', cvv: '', name: '', bank: BANKS[0], wallet: WALLETS[0].name });

  const draft = readSession<BookingDraft>('cineflow_booking');
  if (!draft?.show) return <Navigate to="/movies" replace />;
  if (!draft.selectedSeats?.length) return <Navigate to={`/booking/${draft.show._id}`} replace />;

  const { movie, show, selectedSeats, total } = draft;
  const convenience = Math.round(total * CONVENIENCE_RATE);
  const grandTotal = total + convenience;
  const when = new Date(show.showTime).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  const validate = () => {
    if (method === 'upi' && !/^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(f.upiId)) return 'Enter a valid UPI ID, like name@okbank';
    if (method === 'card') {
      if (f.cardNumber.replace(/\s/g, '').length < 15) return 'Enter a valid card number';
      if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(f.expiry)) return 'Enter expiry as MM/YY';
      if (!/^\d{3,4}$/.test(f.cvv)) return 'Enter the 3 or 4 digit CVV';
      if (!f.name.trim()) return 'Enter the name on the card';
    }
    return '';
  };

  const pay = async (e: FormEvent) => {
    e.preventDefault();
    const problem = validate();
    setError(problem);
    if (problem) return;
    setProcessing(true);
    await new Promise(r => setTimeout(r, 1500)); // Simulated payment

    const ref = `CF${crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase()}`;
    const booking: LocalBooking = {
      ref, movie, show, selectedSeats, total: grandTotal,
      user: { name: `${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim(), email: user?.email },
      paymentMethod: method,
      bookedAt: new Date().toISOString(),
    };
    addLocalBooking(user, booking);
    sessionStorage.setItem('cineflow_confirmation', JSON.stringify(booking));
    sessionStorage.removeItem('cineflow_booking');
    navigate(`/booking-confirmation/${ref}`, { replace: true });
  };

  const input = (key: keyof typeof f, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, format?: (v: string) => string) => (
    <div>
      <label htmlFor={`pay-${key}`} className="label">{label}</label>
      <input id={`pay-${key}`} value={f[key]} className="input-field"
        onChange={e => setF(prev => ({ ...prev, [key]: format ? format(e.target.value) : e.target.value }))} {...props} />
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button onClick={() => navigate(-1)} className="btn-ghost btn-sm -ml-3"><ChevronLeft className="w-4 h-4" /> Change seats</button>
        <Steps current={1} />
      </div>
      <h1 className="text-3xl font-bold mt-6">Payment</h1>

      <div className="grid lg:grid-cols-[1fr_380px] gap-6 mt-8 items-start">
        <form onSubmit={pay} noValidate className="panel p-5 sm:p-7">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5" role="radiogroup" aria-label="Payment method">
            {METHODS.map(({ id, label, Icon }) => (
              <button key={id} type="button" role="radio" aria-checked={method === id} onClick={() => { setMethod(id); setError(''); }}
                className={`h-20 rounded-xl border flex flex-col items-center justify-center gap-2 text-sm font-medium transition-colors ${
                  method === id ? 'border-cinema-red bg-cinema-red/10 text-cinema-off-white' : 'border-cinema-border bg-cinema-card text-cinema-muted hover:text-cinema-off-white'}`}>
                <Icon className="w-5 h-5" /> {label}
              </button>
            ))}
          </div>

          <div className="mt-6 space-y-4">
            {method === 'upi' && (
              <>
                {input('upiId', 'UPI ID', { placeholder: 'name@okbank', autoComplete: 'off', inputMode: 'email' })}
                <div className="flex items-center gap-4 text-cinema-muted" aria-label="Supported UPI apps">
                  <SiGooglepay className="w-10 h-6" aria-label="Google Pay" />
                  <SiPhonepe className="w-5 h-5" aria-label="PhonePe" />
                  <SiPaytm className="w-10 h-6" aria-label="Paytm" />
                </div>
              </>
            )}
            {method === 'card' && (
              <>
                {input('cardNumber', 'Card number', { placeholder: '1234 5678 9012 3456', inputMode: 'numeric', autoComplete: 'cc-number' }, formatCard)}
                <div className="grid grid-cols-2 gap-4">
                  {input('expiry', 'Expiry', { placeholder: 'MM/YY', inputMode: 'numeric', autoComplete: 'cc-exp' }, formatExpiry)}
                  {input('cvv', 'CVV', { placeholder: '123', type: 'password', inputMode: 'numeric', maxLength: 4, autoComplete: 'cc-csc' })}
                </div>
                {input('name', 'Name on card', { placeholder: 'As printed on the card', autoComplete: 'cc-name' })}
                <div className="flex items-center gap-3 text-cinema-muted" aria-label="Accepted cards">
                  <SiVisa className="w-10 h-6" aria-label="Visa" />
                  <SiMastercard className="w-7 h-6" aria-label="Mastercard" />
                  <SiAmericanexpress className="w-6 h-6" aria-label="American Express" />
                </div>
              </>
            )}
            {method === 'netbanking' && (
              <div>
                <label htmlFor="pay-bank" className="label">Bank</label>
                <select id="pay-bank" value={f.bank} onChange={e => setF(p => ({ ...p, bank: e.target.value }))} className="input-field">
                  {BANKS.map(b => <option key={b}>{b}</option>)}
                </select>
              </div>
            )}
            {method === 'wallet' && (
              <div className="grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="Wallet">
                {WALLETS.map(({ name, Icon }) => (
                  <button key={name} type="button" role="radio" aria-checked={f.wallet === name} onClick={() => setF(p => ({ ...p, wallet: name }))}
                    className={`h-16 rounded-xl border flex flex-col items-center justify-center gap-1.5 text-xs font-medium transition-colors ${
                      f.wallet === name ? 'border-cinema-red bg-cinema-red/10 text-cinema-off-white' : 'border-cinema-border bg-cinema-card text-cinema-muted'}`}>
                    <Icon className="w-6 h-6" /> {name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {error && <p role="alert" className="mt-4 text-sm text-cinema-red-light">{error}</p>}

          <button type="submit" disabled={processing} className="btn-primary btn-lg w-full mt-7">
            {processing ? <><LoaderCircle className="w-4 h-4 animate-spin" /> Processing payment</> : <><Lock className="w-4 h-4" /> Pay ₹{grandTotal.toLocaleString('en-IN')}</>}
          </button>
          <p className="text-xs text-cinema-muted mt-4 flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-4 h-4" /> Demo checkout. No real payment is taken.
          </p>
        </form>

        {/* Summary */}
        <aside className="panel p-5 sm:p-6 lg:sticky lg:top-24">
          <div className="flex gap-4">
            <img src={movie.posterUrl || posterFallback(movie.title, 80, 120)} alt="" onError={e => { e.currentTarget.src = posterFallback(movie.title, 80, 120); }}
              className="w-16 h-24 rounded-xl object-cover flex-shrink-0" />
            <div className="min-w-0 text-sm">
              <p className="font-semibold text-base truncate">{movie.title}</p>
              <p className="text-cinema-muted mt-1.5 flex items-center gap-1.5"><Clapperboard className="w-3.5 h-3.5" /> {show.theaterId?.name || show.theaterName}</p>
              <p className="text-cinema-muted mt-1 flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> {when}</p>
              <p className="text-cinema-muted mt-1 flex items-center gap-1.5"><Armchair className="w-3.5 h-3.5" /> {[...selectedSeats].sort().join(', ')}</p>
            </div>
          </div>
          <dl className="mt-6 pt-5 border-t border-cinema-border space-y-2.5 text-sm">
            <div className="flex justify-between"><dt className="text-cinema-muted">{selectedSeats.length} {selectedSeats.length === 1 ? 'ticket' : 'tickets'}</dt><dd>₹{total.toLocaleString('en-IN')}</dd></div>
            <div className="flex justify-between"><dt className="text-cinema-muted">Convenience fee</dt><dd>₹{convenience.toLocaleString('en-IN')}</dd></div>
            <div className="flex justify-between pt-3 mt-1 border-t border-cinema-border text-base font-semibold"><dt>Total</dt><dd>₹{grandTotal.toLocaleString('en-IN')}</dd></div>
          </dl>
          <p className="mt-5 text-xs text-cinema-muted">Your ticket will be sent to <span className="text-cinema-off-white">{user?.email}</span>.</p>
        </aside>
      </div>
    </div>
  );
}

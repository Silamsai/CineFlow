import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { GoogleLogin, type CredentialResponse } from '@react-oauth/google';
import { jwtDecode } from 'jwt-decode';
import { useAuthContext, type GoogleProfile } from '../context/AuthContext';
import { MOCK_MOVIES } from '../data/mockMovies';
import Logo from '../components/Common/Logo';
import { Armchair, Zap, QrCode, Eye, EyeOff, LoaderCircle, Mail, Lock, User, ArrowRight, TriangleAlert } from '../components/ui/icons';
import type { User as AppUser } from '../types';

const GOOGLE_ENABLED = !!import.meta.env.VITE_GOOGLE_CLIENT_ID;

/** Only allow same-site relative redirects (no open redirects) */
const safeNext = (next: string | null) => (next && next.startsWith('/') && !next.startsWith('//') ? next : '/');
const errorMessage = (err: unknown) => (err instanceof Error ? err.message : 'Something went wrong');

// ── Layout ────────────────────────────────────────────────────────────────────
function AuthLayout({ title, subtitle, children }: { title: string; subtitle: ReactNode; children: ReactNode }) {
  const posters = MOCK_MOVIES.slice(0, 6);
  return (
    <div className="min-h-screen grid lg:grid-cols-[1.05fr_1fr] bg-cinema-black">
      {/* Brand panel */}
      <aside className="hidden lg:flex relative overflow-hidden bg-cinema-dark border-r border-cinema-border p-12 flex-col justify-between">
        <div className="absolute inset-0 grid grid-cols-3 gap-3 p-6 opacity-[0.18] -rotate-6 scale-125 pointer-events-none" aria-hidden="true">
          {[...posters, ...posters].map((m, i) => (
            <img key={i} src={m.posterUrl} alt="" className="w-full aspect-[2/3] object-cover rounded-xl" />
          ))}
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-cinema-dark via-cinema-dark/85 to-cinema-dark/40" aria-hidden="true" />

        <Link to="/" className="relative" aria-label="CineFlow home"><Logo height={30} /></Link>

        <div className="relative max-w-md">
          <h2 className="text-4xl font-bold leading-[1.1]">Your next movie night starts here.</h2>
          <p className="text-cinema-muted mt-4 text-[15px] leading-relaxed">
            Find showtimes near you, pick the exact seats you want, and get your ticket in seconds.
          </p>
          <ul className="mt-8 space-y-4">
            {[
              { Icon: Armchair, text: 'Choose your seats on a live seat map' },
              { Icon: Zap, text: 'Book in under a minute' },
              { Icon: QrCode, text: 'Instant QR e-tickets, no printing' },
            ].map(({ Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-sm">
                <span className="w-9 h-9 rounded-xl bg-cinema-red/15 text-cinema-red-light flex items-center justify-center">
                  <Icon className="w-[18px] h-[18px]" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-cinema-muted">© {new Date().getFullYear()} CineFlow</p>
      </aside>

      {/* Form panel */}
      <main className="flex items-center justify-center px-5 py-12">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="w-full max-w-[400px]">
          <Link to="/" className="lg:hidden inline-block mb-10" aria-label="CineFlow home"><Logo height={28} /></Link>
          <h1 className="text-3xl font-bold">{title}</h1>
          <p className="text-cinema-muted text-sm mt-2">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </motion.div>
      </main>
    </div>
  );
}

// ── Pieces ────────────────────────────────────────────────────────────────────
interface FieldProps {
  id: string; label: string; type?: string; value: string; onChange: (v: string) => void;
  icon: typeof Mail; error?: string; autoComplete?: string; placeholder?: string; trailing?: ReactNode;
}

function Field({ id, label, type = 'text', value, onChange, icon: Icon, error, autoComplete, placeholder, trailing }: FieldProps) {
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <div className="relative">
        <Icon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-cinema-muted pointer-events-none" />
        <input id={id} type={type} value={value} onChange={e => onChange(e.target.value)}
          autoComplete={autoComplete} placeholder={placeholder}
          aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined}
          className={`input-field pl-10 ${trailing ? 'pr-11' : ''} ${error ? 'border-cinema-red focus:ring-cinema-red/20' : ''}`} />
        {trailing && <div className="absolute right-1.5 top-1/2 -translate-y-1/2">{trailing}</div>}
      </div>
      {error && <p id={`${id}-error`} className="mt-1.5 text-xs text-cinema-red-light">{error}</p>}
    </div>
  );
}

function PasswordToggle({ shown, onToggle }: { shown: boolean; onToggle: () => void }) {
  return (
    <button type="button" onClick={onToggle} aria-label={shown ? 'Hide password' : 'Show password'}
      className="w-8 h-8 rounded-lg flex items-center justify-center text-cinema-muted hover:text-cinema-off-white">
      {shown ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
    </button>
  );
}

function FormError({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-cinema-red/40 bg-cinema-red/10 px-3.5 py-3 text-sm text-cinema-red-light">
      <TriangleAlert className="w-4 h-4 mt-0.5 flex-shrink-0" />
      {message}
    </div>
  );
}

function GoogleButton({ onDone }: { onDone: (user: AppUser) => void }) {
  const { googleLogin } = useAuthContext();
  if (!GOOGLE_ENABLED) return null;
  const onSuccess = async (res: CredentialResponse) => {
    try {
      if (!res.credential) throw new Error('No Google credential');
      onDone(await googleLogin(jwtDecode<GoogleProfile>(res.credential)));
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };
  return (
    <>
      <div className="flex items-center gap-3 my-6 text-xs text-cinema-muted">
        <span className="h-px flex-1 bg-cinema-border" /> or <span className="h-px flex-1 bg-cinema-border" />
      </div>
      <div className="flex justify-center">
        <GoogleLogin onSuccess={onSuccess} onError={() => toast.error('Google sign-in failed')}
          theme="filled_black" shape="pill" size="large" width="400" text="continue_with" />
      </div>
    </>
  );
}

const useFinish = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  return (user: AppUser, greeting: string) => {
    if (user.isAdmin) {
      localStorage.setItem('cineflow_admin', 'true');
      toast.success('Signed in as administrator');
      navigate('/admin', { replace: true });
      return;
    }
    toast.success(greeting);
    navigate(safeNext(params.get('next')), { replace: true });
  };
};

// ── Login ─────────────────────────────────────────────────────────────────────
export function Login() {
  const { login, isSignedIn } = useAuthContext();
  const [params] = useSearchParams();
  const finish = useFinish();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  if (isSignedIn && !loading) return <Navigate to={safeNext(params.get('next'))} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    if (!/^\S+@\S+\.\S+$/.test(email)) next.email = 'Enter a valid email address';
    if (!password) next.password = 'Enter your password';
    setErrors(next);
    setFormError('');
    if (Object.keys(next).length) return;
    setLoading(true);
    try {
      const user = await login(email.trim(), password);
      finish(user, `Welcome back, ${user.firstName || 'there'}`);
    } catch (err) {
      setFormError(errorMessage(err) === 'Invalid credentials' ? 'That email and password don\'t match.' : errorMessage(err));
      setLoading(false);
    }
  };

  const nextQs = params.get('next') ? `?next=${encodeURIComponent(params.get('next')!)}` : '';
  return (
    <AuthLayout title="Sign in" subtitle={<>New to CineFlow? <Link to={`/signup${nextQs}`} className="text-cinema-red-light font-medium hover:underline">Create an account</Link></>}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <FormError message={formError} />
        <Field id="email" label="Email" type="email" value={email} onChange={setEmail} icon={Mail}
          autoComplete="email" placeholder="you@example.com" error={errors.email} />
        <Field id="password" label="Password" type={showPw ? 'text' : 'password'} value={password} onChange={setPassword} icon={Lock}
          autoComplete="current-password" placeholder="Your password" error={errors.password}
          trailing={<PasswordToggle shown={showPw} onToggle={() => setShowPw(!showPw)} />} />
        <button type="submit" disabled={loading} className="btn-primary btn-lg w-full mt-2">
          {loading ? <LoaderCircle className="w-4 h-4 animate-spin" /> : <>Sign in <ArrowRight className="w-4 h-4" /></>}
        </button>
      </form>
      <GoogleButton onDone={(u) => finish(u, `Welcome, ${u.firstName || 'there'}`)} />
    </AuthLayout>
  );
}

// ── Sign up ───────────────────────────────────────────────────────────────────
const strengthOf = (pw: string) => {
  let s = 0;
  if (pw.length >= 8) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return s;
};
const STRENGTH = [
  { label: 'Too weak', color: 'bg-cinema-red' },
  { label: 'Weak', color: 'bg-cinema-red' },
  { label: 'Okay', color: 'bg-amber-500' },
  { label: 'Good', color: 'bg-emerald-500' },
  { label: 'Strong', color: 'bg-emerald-500' },
];

export function Signup() {
  const { signup, isSignedIn } = useAuthContext();
  const [params] = useSearchParams();
  const finish = useFinish();
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', password: '' });
  const [showPw, setShowPw] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof typeof form, string>>>({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);
  const set = (k: keyof typeof form) => (v: string) => setForm(f => ({ ...f, [k]: v }));

  if (isSignedIn && !loading) return <Navigate to={safeNext(params.get('next'))} replace />;

  const strength = strengthOf(form.password);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    if (!form.firstName.trim()) next.firstName = 'Enter your first name';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) next.email = 'Enter a valid email address';
    if (form.password.length < 8) next.password = 'Use at least 8 characters';
    setErrors(next);
    setFormError('');
    if (Object.keys(next).length) return;
    setLoading(true);
    try {
      const user = await signup({ ...form, email: form.email.trim() });
      finish(user, `Welcome to CineFlow, ${user.firstName || 'there'}`);
    } catch (err) {
      setFormError(errorMessage(err) === 'User already exists' ? 'An account with this email already exists. Try signing in.' : errorMessage(err));
      setLoading(false);
    }
  };

  const nextQs = params.get('next') ? `?next=${encodeURIComponent(params.get('next')!)}` : '';
  return (
    <AuthLayout title="Create your account" subtitle={<>Already have one? <Link to={`/login${nextQs}`} className="text-cinema-red-light font-medium hover:underline">Sign in</Link></>}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <FormError message={formError} />
        <div className="grid grid-cols-2 gap-3">
          <Field id="firstName" label="First name" value={form.firstName} onChange={set('firstName')} icon={User}
            autoComplete="given-name" placeholder="Aarav" error={errors.firstName} />
          <Field id="lastName" label="Last name" value={form.lastName} onChange={set('lastName')} icon={User}
            autoComplete="family-name" placeholder="Sharma" />
        </div>
        <Field id="email" label="Email" type="email" value={form.email} onChange={set('email')} icon={Mail}
          autoComplete="email" placeholder="you@example.com" error={errors.email} />
        <div>
          <Field id="password" label="Password" type={showPw ? 'text' : 'password'} value={form.password} onChange={set('password')} icon={Lock}
            autoComplete="new-password" placeholder="At least 8 characters" error={errors.password}
            trailing={<PasswordToggle shown={showPw} onToggle={() => setShowPw(!showPw)} />} />
          {form.password && (
            <div className="mt-2 flex items-center gap-3" aria-live="polite">
              <div className="flex-1 grid grid-cols-4 gap-1">
                {[0, 1, 2, 3].map(i => (
                  <span key={i} className={`h-1 rounded-full ${i < strength ? STRENGTH[strength].color : 'bg-cinema-border'}`} />
                ))}
              </div>
              <span className="text-xs text-cinema-muted w-16 text-right">{STRENGTH[strength].label}</span>
            </div>
          )}
        </div>
        <button type="submit" disabled={loading} className="btn-primary btn-lg w-full mt-2">
          {loading ? <LoaderCircle className="w-4 h-4 animate-spin" /> : <>Create account <ArrowRight className="w-4 h-4" /></>}
        </button>
        <p className="text-xs text-cinema-muted text-center">
          By creating an account you agree to our <Link to="/privacy" className="underline hover:text-cinema-off-white">Privacy Policy</Link>.
        </p>
      </form>
      <GoogleButton onDone={(u) => finish(u, `Welcome to CineFlow, ${u.firstName || 'there'}`)} />
    </AuthLayout>
  );
}

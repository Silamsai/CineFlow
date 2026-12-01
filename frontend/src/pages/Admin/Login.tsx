import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Lock, Eye, EyeOff, ShieldCheck, Mail, LoaderCircle, TriangleAlert, ChevronLeft } from '../../components/ui/icons';
import Logo from '../../components/Common/Logo';
import { useAuthContext } from '../../context/AuthContext';

export default function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { login } = useAuthContext();

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const userData = await login(email, password);
      if (userData.isAdmin) {
        localStorage.setItem('cineflow_admin', 'true');
        navigate('/admin');
      } else {
        setError('Access denied. Admin privileges required.');
      }
    } catch (err) {
      setError((err instanceof Error && err.message) || 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-cinema-black flex flex-col items-center justify-center px-4 py-12">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-[400px]">
        <Link to="/" className="btn-ghost btn-sm -ml-3 mb-8"><ChevronLeft className="w-4 h-4" /> Back to site</Link>
        <div className="panel p-7 sm:p-8 shadow-pop">
          <div className="flex items-center justify-between">
            <Logo height={26} />
            <span className="badge bg-cinema-red/15 text-cinema-red-light"><ShieldCheck className="w-3.5 h-3.5" /> Admin</span>
          </div>
          <h1 className="text-2xl font-bold mt-8">Admin sign in</h1>
          <p className="text-sm text-cinema-muted mt-1.5">Manage movies, theaters, bookings and users.</p>

          <form onSubmit={handleLogin} className="space-y-4 mt-7">
            {error && (
              <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-cinema-red/40 bg-cinema-red/10 px-3.5 py-3 text-sm text-cinema-red-light">
                <TriangleAlert className="w-4 h-4 mt-0.5 flex-shrink-0" /> {error}
              </div>
            )}
            <div>
              <label htmlFor="a-email" className="label">Email</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-cinema-muted" />
                <input id="a-email" type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="username"
                  placeholder="admin@example.com" className="input-field pl-10" />
              </div>
            </div>
            <div>
              <label htmlFor="a-password" className="label">Password</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-cinema-muted" />
                <input id="a-password" type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} required
                  autoComplete="current-password" placeholder="Your password" className="input-field pl-10 pr-11" />
                <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-xl flex items-center justify-center text-cinema-muted hover:text-cinema-off-white">
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <button type="submit" disabled={loading} className="btn-primary btn-lg w-full">
              {loading ? <LoaderCircle className="w-4 h-4 animate-spin" /> : <><Lock className="w-4 h-4" /> Sign in</>}
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}

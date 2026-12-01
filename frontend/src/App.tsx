import { useEffect, type ReactNode } from 'react';
import { Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import { useAuthContext } from './context/AuthContext';
import Navbar from './components/Common/Navbar';
import Footer from './components/Common/Footer';
import { PageLoader } from './components/Common/LoadingSpinner';
import { useUIStore } from './store';
import { Clapperboard } from './components/ui/icons';

import Home from './pages/Home';
import Movies from './pages/Movies';
import MovieDetail from './pages/MovieDetail';
import Booking from './pages/Booking';
import Payment from './pages/Payment';
import BookingConfirmation from './pages/BookingConfirmation';
import MyBookings from './pages/MyBookings';
import Profile from './pages/Profile';
import AdminLogin from './pages/Admin/Login';
import AdminDashboard from './pages/Admin/Dashboard';
import AdminMoviesPage from './pages/Admin/Movies';
import AdminTheatersPage from './pages/Admin/Theaters';
import AdminBookingsPage from './pages/Admin/Bookings';
import AdminUsersPage from './pages/Admin/Users';
import AdminLayout from './layouts/AdminLayout';
import { Login, Signup } from './pages/Auth';
import { About, Careers, Press, Blog, Help, Contact, Refunds, Privacy } from './pages/StaticPages';

// ── Admin auth via localStorage & Context ───────────────────────────────────
function AdminRoute({ children }: { children: ReactNode }) {
  const { user, isLoaded, isSignedIn } = useAuthContext();
  const isAdminLocal = localStorage.getItem('cineflow_admin') === 'true';
  
  if (!isLoaded) return <PageLoader />;
  if (!isAdminLocal || !isSignedIn || !user?.isAdmin) {
    return <Navigate to="/admin/login" replace />;
  }
  return children;
}

// ── User route ─────────────────────────────────────────────────────────────
function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isSignedIn, isLoaded } = useAuthContext();
  const location = useLocation();
  if (!isLoaded) return <PageLoader />;
  if (!isSignedIn) {
    // Send them to sign in, then straight back here
    return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  }
  return children;
}

function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-cinema-black">
      <Navbar />
      <main className="flex-1 pt-16">{children}</main>
      <Footer />
    </div>
  );
}

function NotFound() {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center text-center px-4">
      <span className="w-14 h-14 rounded-2xl bg-cinema-red/15 text-cinema-red-light flex items-center justify-center mb-6">
        <Clapperboard className="w-7 h-7" />
      </span>
      <p className="eyebrow mb-2">Error 404</p>
      <h1 className="text-4xl font-bold mb-3">This scene was cut</h1>
      <p className="text-cinema-muted mb-8 max-w-sm">The page you're looking for doesn't exist or has moved.</p>
      <Link to="/" className="btn-primary">Back to home</Link>
    </div>
  );
}

export default function App() {
  const theme = useUIStore((state) => state.theme);

  useEffect(() => {
    if (theme === 'light') {
      document.documentElement.classList.add('light');
    } else {
      document.documentElement.classList.remove('light');
    }
  }, [theme]);

  return (
    <Routes>
      {/* Admin */}
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/admin" element={<AdminRoute><AdminLayout /></AdminRoute>}>
        <Route index element={<AdminDashboard />} />
        <Route path="movies"   element={<AdminMoviesPage />} />
        <Route path="theaters" element={<AdminTheatersPage />} />
        <Route path="bookings" element={<AdminBookingsPage />} />
        <Route path="users"    element={<AdminUsersPage />} />
        <Route path="payments" element={<AdminBookingsPage />} />
      </Route>

      {/* Auth */}
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />

      {/* Public */}
      <Route path="/" element={<PublicLayout><Home /></PublicLayout>} />
      <Route path="/movies" element={<PublicLayout><Movies /></PublicLayout>} />
      <Route path="/movies/:id" element={<PublicLayout><MovieDetail /></PublicLayout>} />
      <Route path="/booking/:showId" element={<PublicLayout><ProtectedRoute><Booking /></ProtectedRoute></PublicLayout>} />
      <Route path="/payment/:bookingId" element={<PublicLayout><ProtectedRoute><Payment /></ProtectedRoute></PublicLayout>} />
      <Route path="/booking-confirmation/:bookingId" element={<PublicLayout><ProtectedRoute><BookingConfirmation /></ProtectedRoute></PublicLayout>} />
      <Route path="/my-bookings" element={<PublicLayout><ProtectedRoute><MyBookings /></ProtectedRoute></PublicLayout>} />
      <Route path="/profile" element={<PublicLayout><ProtectedRoute><Profile /></ProtectedRoute></PublicLayout>} />
      <Route path="/about" element={<PublicLayout><About /></PublicLayout>} />
      <Route path="/careers" element={<PublicLayout><Careers /></PublicLayout>} />
      <Route path="/press" element={<PublicLayout><Press /></PublicLayout>} />
      <Route path="/blog" element={<PublicLayout><Blog /></PublicLayout>} />
      <Route path="/help" element={<PublicLayout><Help /></PublicLayout>} />
      <Route path="/contact" element={<PublicLayout><Contact /></PublicLayout>} />
      <Route path="/refunds" element={<PublicLayout><Refunds /></PublicLayout>} />
      <Route path="/privacy" element={<PublicLayout><Privacy /></PublicLayout>} />
      <Route path="*" element={<PublicLayout><NotFound /></PublicLayout>} />
    </Routes>
  );
}

import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Film, Building2, Ticket, Users, LogOut, Menu, X, ArrowUpRight } from '../components/ui/icons';
import { useAuthContext } from '../context/AuthContext';
import Logo from '../components/Common/Logo';

const ADMIN_LINKS = [
  { label: 'Dashboard', path: '/admin', icon: LayoutDashboard, end: true },
  { label: 'Movies', path: '/admin/movies', icon: Film },
  { label: 'Theaters', path: '/admin/theaters', icon: Building2 },
  { label: 'Bookings', path: '/admin/bookings', icon: Ticket },
  { label: 'Users', path: '/admin/users', icon: Users },
];

export default function AdminLayout() {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuthContext();
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem('cineflow_admin');
    logout();
    navigate('/');
  };

  const sidebar = (
    <div className="h-full flex flex-col">
      <div className="h-16 px-5 flex items-center justify-between border-b border-cinema-border">
        <Link to="/admin" aria-label="Admin home"><Logo height={24} /></Link>
        <span className="badge bg-cinema-red/15 text-cinema-red-light">Admin</span>
      </div>
      <nav className="flex-1 p-3 space-y-1" aria-label="Admin">
        {ADMIN_LINKS.map(({ label, path, icon: Icon, end }) => (
          <NavLink key={path} to={path} end={end} onClick={() => setOpen(false)}
            className={({ isActive }) => `flex items-center gap-3 h-10 px-3 rounded-xl text-sm font-medium transition-colors ${
              isActive ? 'bg-cinema-card text-cinema-off-white border border-cinema-border' : 'text-cinema-muted hover:text-cinema-off-white hover:bg-cinema-card/60'}`}>
            <Icon className="w-[18px] h-[18px]" /> {label}
          </NavLink>
        ))}
        <Link to="/" className="flex items-center gap-3 h-10 px-3 rounded-xl text-sm text-cinema-muted hover:text-cinema-off-white">
          <ArrowUpRight className="w-[18px] h-[18px]" /> View site
        </Link>
      </nav>
      <div className="p-3 border-t border-cinema-border">
        <div className="flex items-center gap-3 px-2 py-2">
          <span className="w-9 h-9 rounded-xl bg-cinema-red text-white text-sm font-bold flex items-center justify-center">{user?.firstName?.[0] ?? 'A'}</span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold truncate">{user?.firstName} {user?.lastName}</p>
            <p className="text-xs text-cinema-muted truncate">{user?.email}</p>
          </div>
          <button onClick={handleLogout} className="icon-btn w-9 h-9" aria-label="Sign out"><LogOut className="w-4 h-4" /></button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-cinema-black">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block fixed inset-y-0 left-0 w-64 bg-cinema-dark border-r border-cinema-border z-40">{sidebar}</aside>

      {/* Mobile top bar + drawer */}
      <header className="lg:hidden sticky top-0 z-40 h-14 px-4 flex items-center justify-between bg-cinema-dark/95 backdrop-blur border-b border-cinema-border">
        <Logo height={22} />
        <button onClick={() => setOpen(true)} className="icon-btn" aria-label="Open menu"><Menu className="w-5 h-5" /></button>
      </header>
      {open && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-cinema-dark border-r border-cinema-border">
            <button onClick={() => setOpen(false)} className="icon-btn absolute top-3 right-3 w-9 h-9 z-10" aria-label="Close menu"><X className="w-4 h-4" /></button>
            {sidebar}
          </aside>
        </div>
      )}

      <main className="lg:pl-64">
        <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-10"><Outlet /></div>
      </main>
    </div>
  );
}

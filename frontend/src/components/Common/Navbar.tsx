import { useState, useEffect, useRef, type FormEvent } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Menu, X, MapPin, ChevronDown, LogOut, User, Ticket, Sun, Moon, Check } from '../ui/icons';
import { useQuery } from '@tanstack/react-query';
import { useAuthContext } from '../../context/AuthContext';
import { theaterService, type CityInfo } from '../../services';
import { useUIStore } from '../../store';
import { CITIES } from '../../data/mockMovies';
import Logo from './Logo';

interface CityModalProps { onClose: () => void; onSelect: (city: string) => void; current: string; canClose?: boolean }

function CityModal({ onClose, onSelect, current, canClose = true }: CityModalProps) {
  const [search, setSearch] = useState('');
  const { data, isLoading, isError } = useQuery({
    queryKey: ['cities'],
    queryFn: () => theaterService.cities().then(r => r.data.data),
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
  // If the API can't be reached, still let people pick any city instead of hanging on skeletons
  const cities: CityInfo[] = isError || !data ? (isLoading ? [] : CITIES.map(city => ({ city, theaters: 0, movies: 0 }))) : data;
  const offline = isError || (!isLoading && !data);
  const q = search.trim().toLowerCase();
  const live = cities.filter(c => c.city.toLowerCase().includes(q));
  const liveNames = new Set(cities.map(c => c.city.toLowerCase()));
  const soon = CITIES.filter(c => !liveNames.has(c.toLowerCase()) && c.toLowerCase().includes(q));

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[100] flex items-start justify-center pt-20 sm:pt-24 px-4"
      onClick={() => { if (canClose) onClose(); }}>
      <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}
        role="dialog" aria-modal="true" aria-labelledby="city-title"
        className="panel w-full max-w-xl p-6 shadow-pop"
        onClick={e => e.stopPropagation()}>
        <div className="flex items-start justify-between mb-5">
          <div>
            <h2 id="city-title" className="text-xl font-bold">Choose your city</h2>
            <p className="text-sm text-cinema-muted mt-1">We'll show the movies and showtimes at cinemas near you.</p>
          </div>
          {canClose && (
            <button onClick={onClose} className="icon-btn w-9 h-9" aria-label="Close"><X className="w-4 h-4" /></button>
          )}
        </div>
        <div className="relative mb-5">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-cinema-muted" />
          <input autoFocus type="text" value={search} onChange={e => setSearch(e.target.value)}
            aria-label="Search city" placeholder="Search city" className="input-field pl-10" />
        </div>

        <div className="max-h-[55vh] overflow-y-auto space-y-5 pr-1">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-cinema-muted mb-2.5">Cities with CineFlow cinemas</p>
            {isLoading ? (
              <div className="grid grid-cols-2 gap-2">{[0, 1, 2, 3].map(i => <div key={i} className="h-14 rounded-xl shimmer" />)}</div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {live.map(c => {
                  const active = c.city === current;
                  return (
                    <button key={c.city} onClick={() => onSelect(c.city)}
                      className={`flex items-center justify-between gap-2 h-14 px-3.5 rounded-xl text-left transition-colors ${
                        active ? 'bg-cinema-red text-white' : 'bg-cinema-card border border-cinema-border hover:border-cinema-muted/40'}`}>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold truncate">{c.city}</span>
                        {!offline && <span className={`block text-xs ${active ? 'text-white/80' : 'text-cinema-muted'}`}>
                          {c.movies} {c.movies === 1 ? 'movie' : 'movies'} · {c.theaters} {c.theaters === 1 ? 'cinema' : 'cinemas'}
                        </span>}
                      </span>
                      {active && <Check className="w-4 h-4 flex-shrink-0" />}
                    </button>
                  );
                })}
                {live.length === 0 && <p className="col-span-full text-sm text-cinema-muted">No cinemas match "{search}".</p>}
              </div>
            )}
          </div>

          {!isLoading && !offline && soon.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-cinema-muted mb-2.5">Coming soon</p>
              <div className="flex flex-wrap gap-2">
                {soon.map(c => <span key={c} className="chip opacity-60 cursor-default hover:text-cinema-muted hover:border-cinema-border">{c}</span>)}
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `h-9 px-3 inline-flex items-center rounded-lg text-sm font-medium transition-colors ${
    isActive ? 'text-cinema-off-white bg-cinema-card' : 'text-cinema-muted hover:text-cinema-off-white'}`;

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showUserMenu, setShowUserMenu] = useState(false);

  const { isSignedIn, user, logout } = useAuthContext();
  const { isMobileMenuOpen, setMobileMenuOpen, theme, toggleTheme, selectedCity, setSelectedCity, hasSelectedCity, cityPickerOpen, setCityPickerOpen } = useUIStore();
  // First visit: ask for a city before anything else
  const showCityModal = cityPickerOpen || !hasSelectedCity;
  const setShowCityModal = setCityPickerOpen;
  const navigate = useNavigate();
  const location = useLocation();
  const userRef = useRef<HTMLDivElement>(null);
  const next = encodeURIComponent(location.pathname + location.search);

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 8);
    handler();
    window.addEventListener('scroll', handler, { passive: true });
    return () => window.removeEventListener('scroll', handler);
  }, []);

  useEffect(() => { setMobileMenuOpen(false); }, [location.pathname, setMobileMenuOpen]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (userRef.current && !userRef.current.contains(e.target as Node)) setShowUserMenu(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/movies?search=${encodeURIComponent(searchQuery.trim())}`);
      setSearchQuery('');
    }
  };

  const handleLogout = () => {
    logout();
    setShowUserMenu(false);
    navigate('/');
  };

  const initials = `${user?.firstName?.[0] ?? ''}${user?.lastName?.[0] ?? ''}`.toUpperCase() || 'U';

  return (
    <>
      <AnimatePresence>
        {showCityModal && (
          <CityModal current={selectedCity} onClose={() => setShowCityModal(false)} onSelect={setSelectedCity} canClose={hasSelectedCity} />
        )}
      </AnimatePresence>

      <header className={`fixed top-0 inset-x-0 z-50 transition-colors duration-300 border-b ${
        scrolled ? 'bg-cinema-black/85 backdrop-blur-xl border-cinema-border' : 'bg-cinema-black/40 backdrop-blur-md border-transparent'}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center gap-2 sm:gap-4">
          <Link to="/" className="flex-shrink-0 mr-2" aria-label="CineFlow home">
            <Logo height={26} />
          </Link>

          <nav className="hidden md:flex items-center gap-1" aria-label="Main">
            <NavLink to="/" end className={navLinkClass}>Home</NavLink>
            <NavLink to="/movies" className={navLinkClass}>Movies</NavLink>
            {isSignedIn && <NavLink to="/my-bookings" className={navLinkClass}>My tickets</NavLink>}
          </nav>

          <form onSubmit={handleSearch} className="hidden lg:block flex-1 max-w-sm ml-auto" role="search">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-cinema-muted" />
              <input type="search" value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                aria-label="Search movies" placeholder="Search movies"
                className="input-field h-10 pl-10" />
            </div>
          </form>

          <div className="flex items-center gap-2 ml-auto lg:ml-0">
            <button onClick={() => setShowCityModal(true)} className="btn-secondary btn-sm h-10 hidden sm:inline-flex" aria-label={`City: ${selectedCity}. Change city`}>
              <MapPin className="w-4 h-4 text-cinema-red-light" />
              {selectedCity}
              <ChevronDown className="w-3.5 h-3.5 text-cinema-muted" />
            </button>

            <button onClick={toggleTheme} className="icon-btn" aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
              {theme === 'dark' ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
            </button>

            {isSignedIn ? (
              <div ref={userRef} className="relative">
                <button onClick={() => setShowUserMenu(!showUserMenu)} aria-haspopup="menu" aria-expanded={showUserMenu}
                  className="flex items-center gap-2 h-10 pl-1 pr-2.5 rounded-xl border border-cinema-border bg-cinema-card hover:border-cinema-muted/40 transition-colors">
                  {user?.profileImage ? (
                    <img src={user.profileImage} alt="" className="w-8 h-8 rounded-lg object-cover" />
                  ) : (
                    <span className="w-8 h-8 rounded-lg bg-cinema-red text-white text-xs font-bold flex items-center justify-center">{initials}</span>
                  )}
                  <span className="text-sm font-medium hidden sm:block max-w-[120px] truncate">{user?.firstName}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-cinema-muted" />
                </button>
                <AnimatePresence>
                  {showUserMenu && (
                    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }}
                      role="menu" className="absolute right-0 top-full mt-2 panel shadow-pop p-1.5 w-60 z-50">
                      <div className="px-3 py-2.5">
                        <p className="text-sm font-semibold truncate">{user?.firstName} {user?.lastName}</p>
                        <p className="text-xs text-cinema-muted truncate">{user?.email}</p>
                      </div>
                      <div className="h-px bg-cinema-border my-1" />
                      <Link to="/my-bookings" role="menuitem" onClick={() => setShowUserMenu(false)}
                        className="flex items-center gap-2.5 h-10 px-3 rounded-lg text-sm text-cinema-muted hover:text-cinema-off-white hover:bg-cinema-card">
                        <Ticket className="w-4 h-4" /> My tickets
                      </Link>
                      <Link to="/profile" role="menuitem" onClick={() => setShowUserMenu(false)}
                        className="flex items-center gap-2.5 h-10 px-3 rounded-lg text-sm text-cinema-muted hover:text-cinema-off-white hover:bg-cinema-card">
                        <User className="w-4 h-4" /> Profile
                      </Link>
                      <div className="h-px bg-cinema-border my-1" />
                      <button onClick={handleLogout} role="menuitem"
                        className="flex items-center gap-2.5 h-10 px-3 w-full rounded-lg text-sm text-cinema-red-light hover:bg-cinema-red/10">
                        <LogOut className="w-4 h-4" /> Sign out
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <div className="hidden sm:flex items-center gap-2">
                <Link to={`/login?next=${next}`} className="btn-ghost btn-sm h-10">Sign in</Link>
                <Link to={`/signup?next=${next}`} className="btn-primary btn-sm h-10">Create account</Link>
              </div>
            )}

            <button className="icon-btn md:hidden" onClick={() => setMobileMenuOpen(!isMobileMenuOpen)}
              aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'} aria-expanded={isMobileMenuOpen}>
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {isMobileMenuOpen && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
              className="md:hidden bg-cinema-dark border-t border-cinema-border overflow-hidden">
              <div className="px-4 py-4 space-y-2">
                <form onSubmit={handleSearch} role="search" className="relative mb-2">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-cinema-muted" />
                  <input type="search" value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                    aria-label="Search movies" placeholder="Search movies" className="input-field pl-10" />
                </form>
                <button onClick={() => setShowCityModal(true)} className="btn-secondary w-full justify-start">
                  <MapPin className="w-4 h-4 text-cinema-red-light" /> {selectedCity}
                </button>
                <NavLink to="/" end className={navLinkClass}>Home</NavLink>
                <NavLink to="/movies" className={navLinkClass}>Movies</NavLink>
                {isSignedIn ? (
                  <>
                    <NavLink to="/my-bookings" className={navLinkClass}>My tickets</NavLink>
                    <NavLink to="/profile" className={navLinkClass}>Profile</NavLink>
                    <button onClick={handleLogout} className="btn-ghost w-full justify-start text-cinema-red-light">
                      <LogOut className="w-4 h-4" /> Sign out
                    </button>
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <Link to={`/login?next=${next}`} className="btn-secondary">Sign in</Link>
                    <Link to={`/signup?next=${next}`} className="btn-primary">Create account</Link>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>
    </>
  );
}

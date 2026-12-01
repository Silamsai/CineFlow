import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuthContext } from '../context/AuthContext';
import { Camera, Mail, LogOut, Heart, Film, Ticket, User, Phone, LoaderCircle, X, Star } from '../components/ui/icons';
import { loadLocalBookings } from '../utils/localBookings';
import { posterFallback } from '../utils/movie';

const MAX_AVATAR_BYTES = 1024 * 1024;

export default function Profile() {
  const { user, updateUser, logout } = useAuthContext();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({ firstName: user?.firstName ?? '', lastName: user?.lastName ?? '', phone: user?.phone ?? '' });
  const [saving, setSaving] = useState(false);

  if (!user) return null;

  const favMovies = user.favoriteMovies || [];
  const favActors = user.favoriteActors || [];
  const ticketCount = loadLocalBookings(user).length;
  const dirty = form.firstName !== (user.firstName ?? '') || form.lastName !== (user.lastName ?? '') || form.phone !== (user.phone ?? '');
  const initials = `${user.firstName?.[0] ?? ''}${user.lastName?.[0] ?? ''}`.toUpperCase() || 'U';

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.firstName.trim()) { toast.error('First name is required'); return; }
    setSaving(true);
    try {
      await updateUser({ firstName: form.firstName.trim(), lastName: form.lastName.trim(), phone: form.phone.trim() });
      toast.success('Profile updated');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save changes');
    } finally {
      setSaving(false);
    }
  };

  const uploadAvatar = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_AVATAR_BYTES) { toast.error('Choose an image under 1 MB'); return; }
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        updateUser({ profileImage: reader.result }).then(() => toast.success('Photo updated')).catch(() => toast.error('Could not update photo'));
      }
    };
    reader.readAsDataURL(file);
  };

  const removeMovie = (id?: string) => updateUser({ favoriteMovies: favMovies.filter(m => m.id !== id) }).catch(() => toast.error('Could not update'));
  const removeActor = (name?: string) => updateUser({ favoriteActors: favActors.filter(a => a.name !== name) }).catch(() => toast.error('Could not update'));

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-10">
      <p className="eyebrow mb-2">Account</p>
      <h1 className="text-4xl font-bold">Profile</h1>

      <div className="grid lg:grid-cols-[300px_1fr] gap-6 mt-8 items-start">
        {/* Identity */}
        <aside className="panel p-6 text-center">
          <div className="relative w-28 h-28 mx-auto">
            {user.profileImage
              ? <img src={user.profileImage} alt="" className="w-full h-full rounded-3xl object-cover" />
              : <span className="w-full h-full rounded-3xl bg-cinema-red text-white text-3xl font-bold font-display flex items-center justify-center">{initials}</span>}
            <button onClick={() => fileRef.current?.click()} aria-label="Change photo"
              className="absolute -bottom-2 -right-2 icon-btn w-9 h-9 bg-cinema-dark">
              <Camera className="w-4 h-4" />
            </button>
            <input ref={fileRef} type="file" accept="image/*" onChange={uploadAvatar} className="hidden" />
          </div>
          <h2 className="text-xl font-bold mt-5">{user.firstName} {user.lastName}</h2>
          <p className="text-sm text-cinema-muted mt-1 flex items-center justify-center gap-1.5 truncate"><Mail className="w-4 h-4" /> {user.email}</p>
          {user.createdAt && <p className="text-xs text-cinema-muted mt-2">Member since {new Date(user.createdAt).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</p>}

          <div className="grid grid-cols-2 gap-2 mt-6">
            <Link to="/my-bookings" className="card card-hover p-3 text-left">
              <Ticket className="w-4 h-4 text-cinema-red-light" />
              <p className="text-xl font-bold font-display mt-2">{ticketCount}</p>
              <p className="text-xs text-cinema-muted">Tickets</p>
            </Link>
            <div className="card p-3 text-left">
              <Heart className="w-4 h-4 text-cinema-red-light" />
              <p className="text-xl font-bold font-display mt-2">{favMovies.length + favActors.length}</p>
              <p className="text-xs text-cinema-muted">Favourites</p>
            </div>
          </div>

          <button onClick={() => { logout(); navigate('/'); }} className="btn-outline w-full mt-6 text-cinema-red-light">
            <LogOut className="w-4 h-4" /> Sign out
          </button>
        </aside>

        <div className="space-y-6">
          {/* Details */}
          <form onSubmit={save} className="panel p-6">
            <h2 className="text-lg font-bold">Personal details</h2>
            <p className="text-sm text-cinema-muted mt-1">Used on your tickets and receipts.</p>
            <div className="grid sm:grid-cols-2 gap-4 mt-6">
              <div>
                <label htmlFor="p-first" className="label">First name</label>
                <div className="relative"><User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-cinema-muted" />
                  <input id="p-first" className="input-field pl-10" value={form.firstName} onChange={e => setForm(f => ({ ...f, firstName: e.target.value }))} autoComplete="given-name" /></div>
              </div>
              <div>
                <label htmlFor="p-last" className="label">Last name</label>
                <input id="p-last" className="input-field" value={form.lastName} onChange={e => setForm(f => ({ ...f, lastName: e.target.value }))} autoComplete="family-name" />
              </div>
              <div>
                <label htmlFor="p-email" className="label">Email</label>
                <div className="relative"><Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-cinema-muted" />
                  <input id="p-email" className="input-field pl-10 opacity-70" value={user.email} disabled /></div>
              </div>
              <div>
                <label htmlFor="p-phone" className="label">Phone</label>
                <div className="relative"><Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-cinema-muted" />
                  <input id="p-phone" type="tel" className="input-field pl-10" placeholder="+91 98765 43210" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} autoComplete="tel" /></div>
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-6">
              {dirty && <button type="button" onClick={() => setForm({ firstName: user.firstName ?? '', lastName: user.lastName ?? '', phone: user.phone ?? '' })} className="btn-ghost">Cancel</button>}
              <button type="submit" disabled={!dirty || saving} className="btn-primary">
                {saving ? <LoaderCircle className="w-4 h-4 animate-spin" /> : 'Save changes'}
              </button>
            </div>
          </form>

          {/* Favourites */}
          <section className="panel p-6">
            <h2 className="text-lg font-bold flex items-center gap-2"><Film className="w-5 h-5 text-cinema-red-light" /> Favourite movies</h2>
            {favMovies.length === 0 ? (
              <p className="text-sm text-cinema-muted mt-3">Tap Save on any movie page to keep it here. <Link to="/movies" className="text-cinema-red-light hover:underline">Browse movies</Link></p>
            ) : (
              <ul className="grid sm:grid-cols-2 gap-3 mt-5">
                {favMovies.map(m => (
                  <li key={m.id} className="card p-3 flex items-center gap-3">
                    <Link to={`/movies/${m.id}`} className="flex items-center gap-3 min-w-0 flex-1 group">
                      <img src={m.poster || posterFallback(m.title ?? '', 48, 72)} alt="" className="w-11 h-16 rounded-lg object-cover flex-shrink-0" />
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold truncate group-hover:text-cinema-red-light">{m.title}</span>
                        <span className="block text-xs text-cinema-muted truncate">{m.genre}</span>
                      </span>
                    </Link>
                    <button onClick={() => removeMovie(m.id)} className="icon-btn w-8 h-8" aria-label={`Remove ${m.title}`}><X className="w-4 h-4" /></button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel p-6">
            <h2 className="text-lg font-bold flex items-center gap-2"><Star className="w-5 h-5 text-cinema-red-light" /> Favourite actors</h2>
            {favActors.length === 0 ? (
              <p className="text-sm text-cinema-muted mt-3">Like cast members on a movie page to follow them here.</p>
            ) : (
              <div className="flex flex-wrap gap-2 mt-5">
                {favActors.map(a => (
                  <span key={a.name} className="chip pr-1.5">
                    {a.name}
                    <button onClick={() => removeActor(a.name)} className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-cinema-border" aria-label={`Remove ${a.name}`}>
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

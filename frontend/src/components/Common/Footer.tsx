import { Link } from 'react-router-dom';
import { FaInstagram, FaXTwitter, FaYoutube, FaGithub } from 'react-icons/fa6';
import { SiThemoviedatabase } from 'react-icons/si';
import { Mail, Phone, MapPin } from '../ui/icons';
import Logo from './Logo';

const COLUMNS = [
  {
    title: 'Movies',
    links: [
      { label: 'Now showing', path: '/movies' },
      { label: 'Top rated', path: '/movies?sort=-rating' },
      { label: 'Trending', path: '/movies?trending=true' },
      { label: 'My tickets', path: '/my-bookings' },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'About us', path: '/about' },
      { label: 'Careers', path: '/careers' },
      { label: 'Press', path: '/press' },
      { label: 'Blog', path: '/blog' },
    ],
  },
  {
    title: 'Support',
    links: [
      { label: 'Help center', path: '/help' },
      { label: 'Contact us', path: '/contact' },
      { label: 'Refund policy', path: '/refunds' },
      { label: 'Privacy policy', path: '/privacy' },
    ],
  },
];

const SOCIALS = [
  { Icon: FaInstagram, href: 'https://instagram.com', label: 'Instagram' },
  { Icon: FaXTwitter, href: 'https://x.com', label: 'X (Twitter)' },
  { Icon: FaYoutube, href: 'https://youtube.com', label: 'YouTube' },
  { Icon: FaGithub, href: 'https://github.com', label: 'GitHub' },
];

export default function Footer() {
  return (
    <footer className="border-t border-cinema-border bg-cinema-dark mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 grid gap-10 lg:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="max-w-sm">
          <Logo height={28} />
          <p className="text-sm text-cinema-muted mt-4 leading-relaxed">
            Showtimes, seats and tickets for the cinemas near you, booked in under a minute.
          </p>
          <ul className="mt-5 space-y-2 text-sm text-cinema-muted">
            <li className="flex items-center gap-2"><Mail className="w-4 h-4" /> support@cineflow.app</li>
            <li className="flex items-center gap-2"><Phone className="w-4 h-4" /> +91 [YOUR SUPPORT NUMBER]</li>
            <li className="flex items-center gap-2"><MapPin className="w-4 h-4" /> Mumbai, India</li>
          </ul>
        </div>

        {COLUMNS.map(col => (
          <nav key={col.title} aria-label={col.title}>
            <h2 className="text-sm font-semibold mb-4 font-body tracking-normal">{col.title}</h2>
            <ul className="space-y-2.5">
              {col.links.map(l => (
                <li key={l.label}>
                  <Link to={l.path} className="text-sm text-cinema-muted hover:text-cinema-off-white transition-colors">{l.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      <div className="border-t border-cinema-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 text-center sm:text-left">
            <p className="text-xs text-cinema-muted">© {new Date().getFullYear()} CineFlow. All rights reserved.</p>
            <a href="https://www.themoviedb.org" target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 text-xs text-cinema-muted hover:text-cinema-off-white">
              <SiThemoviedatabase className="w-6 h-6 text-[#01b4e4]" aria-label="TMDB" />
              Movie data from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.
            </a>
          </div>
          <div className="flex items-center gap-2">
            {SOCIALS.map(({ Icon, href, label }) => (
              <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={label}
                className="icon-btn w-9 h-9">
                <Icon className="w-4 h-4" />
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}

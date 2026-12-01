/**
 * CineFlow logo: a film reel with a play button at its hub and a strip
 * flowing out of it. Wordmark "CineFlow": "Cine" in the text colour
 * (white on dark), "Flow" in brand red.
 */
export function LogoMark({ size = 28, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <mask id="cf-reel-holes">
          <rect width="64" height="64" fill="#fff" />
          <circle cx="30" cy="14.5" r="4.6" fill="#000" />
          <circle cx="45.2" cy="25.6" r="4.6" fill="#000" />
          <circle cx="39.4" cy="43.4" r="4.6" fill="#000" />
          <circle cx="20.6" cy="43.4" r="4.6" fill="#000" />
          <circle cx="14.8" cy="25.6" r="4.6" fill="#000" />
        </mask>
      </defs>
      <circle cx="30" cy="30" r="26" className="fill-cinema-red" mask="url(#cf-reel-holes)" />
      <path d="M26 23.5l11 6.5-11 6.5z" fill="#fff" />
      <path d="M40 53.5c6 4.5 13 5 21 2.5" fill="none" className="stroke-cinema-red" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

export default function Logo({ className = '', height = 28 }: { className?: string; height?: number }) {
  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`} aria-label="CineFlow">
      <LogoMark size={height} />
      <span
        className="font-logo font-bold leading-none tracking-[-0.02em]"
        style={{ fontSize: Math.round(height * 0.7) }}
        aria-hidden="true"
      >
        <span className="text-cinema-off-white">Cine</span><span className="text-cinema-red-light">Flow</span>
      </span>
    </span>
  );
}

import { LoaderCircle } from '../ui/icons';
import { LogoMark } from './Logo';

const SIZES = { sm: 'w-4 h-4', md: 'w-6 h-6', lg: 'w-8 h-8', xl: 'w-10 h-10' };

export function LoadingSpinner({ size = 'md', text = '' }: { size?: keyof typeof SIZES; text?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3" role="status">
      <LoaderCircle className={`${SIZES[size]} text-cinema-red-light animate-spin`} />
      {text ? <p className="text-sm text-cinema-muted">{text}</p> : <span className="sr-only">Loading</span>}
    </div>
  );
}

export function PageLoader() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-cinema-black" role="status">
      <LogoMark size={40} className="animate-pulse" />
      <span className="sr-only">Loading</span>
    </div>
  );
}

export default LoadingSpinner;

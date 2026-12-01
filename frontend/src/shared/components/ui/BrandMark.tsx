import { Link } from 'react-router-dom';
import { storeConfig } from '@/config/store.config';

interface BrandMarkProps {
  inverted?: boolean;
  size?: 'sm' | 'md';
  showTagline?: boolean;
}

/** Identidad visual reutilizable de Horizon (logo oficial + wordmark). */
export function BrandMark({
  inverted = false,
  size = 'md',
  showTagline = false,
}: BrandMarkProps) {
  const imgSize = size === 'sm' ? 'h-8 w-8' : 'h-9 w-9';

  return (
    <Link to="/" className="group inline-flex items-center gap-3">
      <img
        src="/horizon-logo.jpg"
        alt={storeConfig.storeName}
        className={`${imgSize} rounded-md border object-cover transition-transform group-hover:scale-[1.03] ${
          inverted ? 'border-white/20' : 'border-zinc-900/15'
        }`}
      />
      <div className="flex flex-col leading-none">
        <span
          className={`text-sm font-bold tracking-[0.18em] uppercase ${
            inverted ? 'text-white' : 'text-zinc-950'
          }`}
        >
          {storeConfig.storeName}
        </span>
        {showTagline ? (
          <span
            className={`mt-1 text-[10px] font-medium tracking-[0.14em] uppercase ${
              inverted ? 'text-zinc-400' : 'text-zinc-500'
            }`}
          >
            Commerce Core
          </span>
        ) : null}
      </div>
    </Link>
  );
}

import { HorizonMarkSvg } from '@/components/HorizonMarkSvg';
import { horizonConfig } from '@/config/horizon.config';

export function Footer() {
  return (
    <footer className="border-t border-zinc-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-5 py-8 sm:flex-row sm:items-center sm:px-8">
        <div className="flex items-center gap-2.5">
          <span className="flex h-6 w-6 items-center justify-center rounded-[3px] bg-zinc-950 text-white">
            <HorizonMarkSvg className="h-3.5 w-3.5" />
          </span>
          <span className="text-xs font-semibold tracking-[0.22em] text-zinc-950 uppercase">
            {horizonConfig.brandName}
          </span>
          <span className="text-xs text-zinc-400">·</span>
          <span className="text-xs text-zinc-500">{horizonConfig.location}</span>
        </div>

        <p className="font-mono text-[11px] text-zinc-400">
          © {new Date().getFullYear()} {horizonConfig.brandName} · Software a la
          medida, Commerce & ERP
        </p>
      </div>
    </footer>
  );
}

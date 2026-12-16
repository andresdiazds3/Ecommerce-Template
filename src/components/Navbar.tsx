import { ArrowUpRight, Menu, X } from 'lucide-react';
import { AnimatePresence, motion, useScroll, useMotionValueEvent } from 'framer-motion';
import { useState } from 'react';
import { HorizonMarkSvg } from '@/components/HorizonMarkSvg';
import { horizonConfig } from '@/config/horizon.config';

const NAV_ITEMS = [
  { href: '#soluciones', label: 'Soluciones' },
  { href: '#proceso', label: 'Enfoque' },
  { href: '#erp', label: 'ERP Tenderos' },
] as const;

export function Navbar() {
  const { scrollY } = useScroll();
  const [onLightSurface, setOnLightSurface] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useMotionValueEvent(scrollY, 'change', (latest) => {
    const threshold = typeof window !== 'undefined' ? window.innerHeight * 0.78 : 640;
    const next = latest > threshold;
    if (next !== onLightSurface) {
      setOnLightSurface(next);
    }
  });

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 border-b backdrop-blur-md transition-colors duration-300 ${
        onLightSurface
          ? 'border-zinc-200/80 bg-white/85 text-zinc-950'
          : 'border-white/10 bg-black/70 text-white'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
        <a
          href="#inicio"
          className="group inline-flex items-center gap-2.5 focus:outline-none"
        >
          <span
            className={`flex h-7 w-7 items-center justify-center rounded-[4px] border transition-colors ${
              onLightSurface
                ? 'border-zinc-950 bg-zinc-950 text-white'
                : 'border-white/20 bg-white/5 text-white group-hover:border-white/40'
            }`}
          >
            <HorizonMarkSvg className="h-4 w-4" />
          </span>
          <span className="text-[13px] font-semibold tracking-[0.24em] uppercase">
            {horizonConfig.brandName}
          </span>
        </a>

        <nav className="hidden items-center gap-8 md:flex" aria-label="Navegación principal">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className={`text-[13px] font-medium transition-colors ${
                onLightSurface
                  ? 'text-zinc-500 hover:text-zinc-950'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <a
            href="#contacto"
            className={`hidden items-center gap-1.5 rounded-[4px] px-3.5 py-2 text-xs font-medium tracking-wide transition-colors sm:inline-flex ${
              onLightSurface
                ? 'bg-zinc-950 text-white hover:bg-zinc-800'
                : 'bg-white text-black hover:bg-zinc-200'
            }`}
          >
            <span>Hablemos</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>

          <button
            type="button"
            aria-label={mobileOpen ? 'Cerrar menú' : 'Abrir menú'}
            onClick={() => setMobileOpen((prev) => !prev)}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-[4px] transition-colors md:hidden ${
              onLightSurface ? 'hover:bg-zinc-100' : 'hover:bg-white/10'
            }`}
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen ? (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className={`overflow-hidden border-t md:hidden ${
              onLightSurface
                ? 'border-zinc-200 bg-white text-zinc-950'
                : 'border-white/10 bg-black text-white'
            }`}
          >
            <nav className="flex flex-col gap-1 px-5 py-4">
              {NAV_ITEMS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-[4px] px-3 py-2.5 text-sm font-medium transition-colors ${
                    onLightSurface ? 'hover:bg-zinc-100' : 'hover:bg-white/10'
                  }`}
                >
                  {item.label}
                </a>
              ))}
              <a
                href="#contacto"
                onClick={() => setMobileOpen(false)}
                className={`mt-2 inline-flex items-center justify-center gap-1.5 rounded-[4px] px-4 py-2.5 text-sm font-medium ${
                  onLightSurface
                    ? 'bg-zinc-950 text-white'
                    : 'bg-white text-black'
                }`}
              >
                <span>Hablemos</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </nav>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </header>
  );
}

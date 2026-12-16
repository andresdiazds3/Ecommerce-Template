import { ArrowDown, ArrowRight } from 'lucide-react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useSpring,
} from 'framer-motion';
import type { MouseEvent } from 'react';
import { HorizonMarkSvg } from '@/components/HorizonMarkSvg';

/**
 * Hero arquitectónico full-bleed en negro absoluto.
 * Permanece fijo (sticky) mientras la lámina editorial blanca asciende al hacer scroll.
 */
export function HeroSection() {
  const pointerX = useMotionValue(50);
  const pointerY = useMotionValue(44);
  const smoothX = useSpring(pointerX, { stiffness: 120, damping: 24 });
  const smoothY = useSpring(pointerY, { stiffness: 120, damping: 24 });

  const spotlight = useMotionTemplate`radial-gradient(520px circle at ${smoothX}% ${smoothY}%, rgba(255,255,255,0.095), rgba(0,0,0,0) 68%)`;

  function handlePointerMove(event: MouseEvent<HTMLElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
    pointerX.set(x);
    pointerY.set(y);
  }

  return (
    <section
      id="inicio"
      onMouseMove={handlePointerMove}
      className="sticky top-0 z-0 flex min-h-[100svh] w-full flex-col items-center justify-between overflow-hidden bg-black px-5 pt-20 pb-8 text-white sm:px-8"
    >
      {/* Retícula geométrica sutil + iluminación reactiva al cursor */}
      <div
        aria-hidden="true"
        className="hz-hero-grid pointer-events-none absolute inset-0 opacity-80"
      />
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ background: spotlight }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(255,255,255,0.03) 0%, rgba(0,0,0,0.45) 52%, rgba(0,0,0,0.96) 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="hz-hero-scanline pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-transparent via-white/[0.05] to-transparent"
      />

      {/* Espaciador superior mínimo para balance óptico */}
      <div aria-hidden="true" className="h-4" />

      {/* Núcleo central limpio: Monograma H + declaración directa */}
      <div className="relative z-10 flex max-w-3xl flex-col items-center text-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          className="relative flex h-44 w-44 items-center justify-center sm:h-56 sm:w-56"
        >
          {/* Ejes de precisión mínimos */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-[-28%] top-1/2 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-[-18%] left-1/2 w-px bg-gradient-to-b from-transparent via-white/15 to-transparent"
          />

          <HorizonMarkSvg className="hz-hero-mark-float relative z-10 h-[78%] w-[78%] text-white" />
          <HorizonMarkSvg
            outlineOnly
            className="hz-hero-mark-trace pointer-events-none absolute z-20 h-[78%] w-[78%] text-white"
          />
        </motion.div>

        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
          className="mt-5 font-mono text-[11px] font-medium tracking-[0.34em] text-zinc-400 uppercase"
        >
          Horizon · Ingeniería de Software
        </motion.p>

        <motion.h1
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, delay: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="mt-5 text-balance text-3xl font-medium tracking-[-0.03em] text-white sm:text-5xl sm:leading-[1.08] lg:text-[3.5rem]"
        >
          Construimos software a la medida y comercio digital sin ruido.
        </motion.h1>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.36, ease: [0.22, 1, 0.36, 1] }}
          className="mt-9 flex flex-wrap items-center justify-center gap-3 sm:gap-4"
        >
          <a
            href="#contacto"
            className="group inline-flex h-11 items-center gap-2 rounded-[4px] bg-white px-5 text-sm font-medium text-black transition-colors hover:bg-zinc-200"
          >
            <span>Cotizar un proyecto</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </a>
          <a
            href="#soluciones"
            className="inline-flex h-11 items-center rounded-[4px] border border-white/15 px-5 text-sm font-medium text-zinc-300 transition-colors hover:border-white/35 hover:text-white"
          >
            Explorar soluciones
          </a>
        </motion.div>
      </div>

      {/* Indicador de descenso sutil */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.8, delay: 0.55 }}
        className="relative z-10 pt-4"
      >
        <a
          href="#manifiesto"
          aria-label="Deslizar hacia el contenido"
          className="group inline-flex h-10 w-10 items-center justify-center text-zinc-500 transition-colors hover:text-white"
        >
          <ArrowDown className="h-4 w-4 transition-transform duration-300 group-hover:translate-y-1" />
        </a>
      </motion.div>
    </section>
  );
}

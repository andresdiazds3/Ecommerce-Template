import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Plus } from 'lucide-react';
import { useState } from 'react';
import { Reveal } from '@/components/Reveal';

export type SolutionId = 'custom' | 'commerce' | 'erp';

interface SolutionsShowcaseProps {
  onSelectTopic: (topic: SolutionId) => void;
}

const SOLUTIONS: Array<{
  id: SolutionId;
  index: string;
  tag?: string;
  title: string;
  summary: string;
  highlights: string[];
  ctaLabel: string;
}> = [
  {
    id: 'custom',
    index: '01',
    title: 'Proyectos a la medida',
    summary:
      'Desarrollamos plataformas web, sistemas internos y herramientas digitales diseñadas alrededor de cómo opera tu negocio.',
    highlights: [
      'Hecho para tu operación real, sin adaptarte a plantillas rígidas.',
      'Diseño limpio y claro que tu equipo entiende desde el primer día.',
      'Acompañamiento cercano desde la idea inicial hasta el lanzamiento.',
    ],
    ctaLabel: 'Cotizar proyecto a la medida',
  },
  {
    id: 'commerce',
    index: '02',
    title: 'Tiendas online propias',
    summary:
      'Tu propio canal de ventas en línea, rápido y elegante, listo para vender en toda Colombia sin depender de terceros.',
    highlights: [
      'Tu marca y tu dominio propio, sin comisiones ocultas por cada venta.',
      'Pagos con Mercado Pago, transferencia directa o contraentrega.',
      'Catálogo, inventario y seguimiento de pedidos en un solo lugar.',
    ],
    ctaLabel: 'Quiero mi tienda online',
  },
  {
    id: 'erp',
    index: '03',
    tag: 'Próximamente',
    title: 'ERP + Facturación Electrónica',
    summary:
      'Un sistema ágil de ventas, inventario y facturación electrónica pensado específicamente para tenderos y comercios locales.',
    highlights: [
      'Diseñado para el ritmo real de tiendas de barrio y minimercados.',
      'Control diario de ventas, inventario, caja y registro de fiados.',
      'Facturación electrónica ante la DIAN rápida y sin complicaciones.',
    ],
    ctaLabel: 'Unirme al acceso anticipado',
  },
];

export function SolutionsShowcase({ onSelectTopic }: SolutionsShowcaseProps) {
  const [openId, setOpenId] = useState<SolutionId | null>('custom');

  function handleToggle(id: SolutionId) {
    setOpenId((current) => (current === id ? null : id));
  }

  function handleJumpToContact(topic: SolutionId) {
    onSelectTopic(topic);
    document.getElementById('contacto')?.scrollIntoView({ behavior: 'smooth' });
  }

  return (
    <section
      id="soluciones"
      className="mx-auto max-w-6xl scroll-mt-24 px-5 pb-20 sm:px-8 sm:pb-28"
    >
      <Reveal className="mb-10 flex flex-col justify-between gap-4 sm:mb-14 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-[11px] font-medium tracking-[0.22em] text-zinc-400 uppercase">
            02 / Soluciones
          </p>
          <h2 className="mt-2 text-2xl font-medium tracking-[-0.02em] text-zinc-950 sm:text-4xl">
            Tres líneas, un mismo estándar.
          </h2>
        </div>
        <p className="max-w-xs text-sm text-zinc-500">
          Toca cada línea para ver qué incluye y cómo podemos ayudarte.
        </p>
      </Reveal>

      <div className="border-t border-zinc-200">
        {SOLUTIONS.map((item, idx) => {
          const isOpen = openId === item.id;

          return (
            <Reveal key={item.id} delay={idx * 0.06}>
              <div className="border-b border-zinc-200 transition-colors">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => handleToggle(item.id)}
                  className="group flex w-full items-start justify-between gap-4 py-7 text-left sm:items-center sm:py-9"
                >
                  <div className="grid flex-1 gap-3 sm:grid-cols-12 sm:items-baseline sm:gap-8">
                    <div className="flex items-center gap-3 sm:col-span-5">
                      <span
                        className={`font-mono text-xs tracking-[0.18em] transition-colors ${
                          isOpen
                            ? 'text-zinc-950'
                            : 'text-zinc-400 group-hover:text-zinc-700'
                        }`}
                      >
                        {item.index}
                      </span>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h3 className="text-lg font-medium tracking-[-0.015em] text-zinc-950 sm:text-2xl">
                          {item.title}
                        </h3>
                        {item.tag ? (
                          <span className="rounded-[2px] border border-zinc-300 px-2 py-0.5 font-mono text-[10px] tracking-[0.14em] text-zinc-600 uppercase">
                            {item.tag}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <p className="text-sm leading-relaxed text-zinc-500 sm:col-span-7 sm:text-base">
                      {item.summary}
                    </p>
                  </div>

                  <span
                    className={`mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-all duration-300 sm:mt-0 ${
                      isOpen
                        ? 'border-zinc-950 bg-zinc-950 text-white'
                        : 'border-zinc-200 text-zinc-500 group-hover:border-zinc-950 group-hover:text-zinc-950'
                    }`}
                  >
                    <Plus
                      className={`h-4 w-4 transition-transform duration-300 ${
                        isOpen ? 'rotate-45' : 'rotate-0'
                      }`}
                    />
                  </span>
                </button>

                <AnimatePresence initial={false}>
                  {isOpen ? (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="pb-8 pt-1 sm:pl-9 sm:pb-10">
                        <div className="grid gap-6 border-t border-zinc-100 pt-6 sm:grid-cols-3">
                          {item.highlights.map((point, pointIndex) => (
                            <div key={point} className="space-y-1.5">
                              <span className="font-mono text-[10px] tracking-[0.18em] text-zinc-400">
                                {item.index}.{pointIndex + 1}
                              </span>
                              <p className="text-sm leading-relaxed text-zinc-700">
                                {point}
                              </p>
                            </div>
                          ))}
                        </div>

                        <div className="mt-7">
                          <button
                            type="button"
                            onClick={() => handleJumpToContact(item.id)}
                            className="group inline-flex items-center gap-2 rounded-[4px] bg-zinc-950 px-4 py-2.5 text-xs font-medium text-white transition-colors hover:bg-zinc-800"
                          >
                            <span>{item.ctaLabel}</span>
                            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}

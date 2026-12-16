import { ArrowRight } from 'lucide-react';
import { Reveal } from '@/components/Reveal';

interface ErpSpotlightProps {
  onJoinWaitlist: () => void;
}

const ERP_HIGHLIGHTS = [
  {
    code: 'POS',
    title: 'Ventas en segundos',
    detail: 'Pensado para el ritmo real de mostrador, sin pantallas eternas.',
  },
  {
    code: 'DIAN',
    title: 'Facturación electrónica',
    detail: 'Emisión directa, tirilla digital y cumplimiento normativo sin enredos.',
  },
  {
    code: 'CAJA',
    title: 'Inventario y control diario',
    detail: 'Stock actualizado en tiempo real, cierres de caja y registro de fiados.',
  },
] as const;

export function ErpSpotlight({ onJoinWaitlist }: ErpSpotlightProps) {
  return (
    <section id="erp" className="scroll-mt-16 bg-zinc-950 text-white">
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-end">
          <Reveal className="lg:col-span-7">
            <div className="inline-flex items-center gap-2.5">
              <span className="h-1.5 w-1.5 rounded-full bg-white" />
              <span className="font-mono text-[11px] font-medium tracking-[0.22em] text-zinc-400 uppercase">
                Próximamente · Horizon ERP
              </span>
            </div>
            <h2 className="mt-4 text-balance text-3xl font-medium tracking-[-0.025em] text-white sm:text-4xl sm:leading-[1.12]">
              Facturación electrónica y control diario para tenderos, sin
              complicaciones.
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-zinc-400 sm:text-base">
              Estamos construyendo un ERP ligero, rápido y honesto para tiendas
              de barrio, minimercados y comercios locales que merecen
              herramientas modernas a un precio justo.
            </p>
          </Reveal>

          <Reveal delay={0.1} className="lg:col-span-5 lg:text-right">
            <button
              type="button"
              onClick={onJoinWaitlist}
              className="group inline-flex h-11 items-center gap-2 rounded-[4px] bg-white px-5 text-sm font-medium text-black transition-colors hover:bg-zinc-200"
            >
              <span>Solicitar acceso anticipado</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </button>
          </Reveal>
        </div>

        <div className="mt-14 grid gap-6 border-t border-white/10 pt-10 sm:grid-cols-3 sm:gap-8">
          {ERP_HIGHLIGHTS.map((item, idx) => (
            <Reveal key={item.code} delay={idx * 0.08} className="space-y-2">
              <span className="font-mono text-[11px] tracking-[0.2em] text-zinc-500">
                {item.code}
              </span>
              <h3 className="text-base font-medium text-white">{item.title}</h3>
              <p className="text-sm leading-relaxed text-zinc-400">
                {item.detail}
              </p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

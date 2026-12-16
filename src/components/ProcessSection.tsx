import { Reveal } from '@/components/Reveal';

const STEPS = [
  {
    index: '01',
    title: 'Escuchamos el negocio',
    detail:
      'Entendemos tu operación antes de escribir una sola línea de código. Sin soluciones infladas.',
  },
  {
    index: '02',
    title: 'Diseñamos con claridad',
    detail:
      'Interfaces limpias y flujos directos que tu equipo y tus clientes entienden al instante.',
  },
  {
    index: '03',
    title: 'Construimos en limpio',
    detail:
      'Arquitectura modular, pruebas y entregas visibles desde las primeras semanas.',
  },
  {
    index: '04',
    title: 'Acompañamos la salida',
    detail:
      'Despliegue, soporte real y evolución continua mientras tu negocio crece.',
  },
] as const;

export function ProcessSection() {
  return (
    <section
      id="proceso"
      className="mx-auto max-w-6xl scroll-mt-20 border-t border-zinc-200 px-5 py-20 sm:px-8 sm:py-28"
    >
      <Reveal className="mb-12 sm:mb-16">
        <p className="font-mono text-[11px] font-medium tracking-[0.22em] text-zinc-400 uppercase">
          03 / Cómo trabajamos
        </p>
        <h2 className="mt-2 max-w-xl text-2xl font-medium tracking-[-0.02em] text-zinc-950 sm:text-4xl">
          Menos promesas. Más ingeniería que funciona.
        </h2>
      </Reveal>

      <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((step, idx) => (
          <Reveal
            key={step.index}
            delay={idx * 0.07}
            className="border-t border-zinc-200 pt-5"
          >
            <span className="font-mono text-[11px] tracking-[0.2em] text-zinc-400">
              {step.index}
            </span>
            <h3 className="mt-3 text-base font-medium text-zinc-950">
              {step.title}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-500">
              {step.detail}
            </p>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

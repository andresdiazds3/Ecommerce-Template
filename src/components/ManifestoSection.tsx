import { Reveal } from '@/components/Reveal';

export function ManifestoSection() {
  return (
    <section
      id="manifiesto"
      className="mx-auto max-w-6xl scroll-mt-16 px-5 pt-20 pb-16 sm:px-8 sm:pt-28 sm:pb-24"
    >
      <div className="grid gap-8 border-b border-zinc-200 pb-16 lg:grid-cols-12 lg:gap-12 lg:pb-24">
        <Reveal className="lg:col-span-4">
          <p className="font-mono text-[11px] font-medium tracking-[0.22em] text-zinc-400 uppercase">
            01 / Quiénes somos
          </p>
          <h2 className="mt-3 text-2xl font-medium tracking-[-0.02em] text-zinc-950 sm:text-3xl">
            Un equipo en crecimiento, enfocado en construir bien.
          </h2>
        </Reveal>

        <Reveal delay={0.1} className="space-y-5 lg:col-span-7 lg:col-start-6">
          <p className="text-base leading-relaxed text-zinc-700 sm:text-lg sm:leading-relaxed">
            En Horizon diseñamos y desarrollamos software a la medida para
            empresas que necesitan soluciones reales, no plantillas genéricas.
          </p>
          <p className="text-sm leading-relaxed text-zinc-500 sm:text-base">
            Hoy acompañamos a marcas y negocios con tiendas online propias de
            alto rendimiento, tomamos proyectos de desarrollo a la medida y
            estamos construyendo nuestro próximo ERP con facturación electrónica
            pensado para tenderos y comercios en Colombia.
          </p>
        </Reveal>
      </div>
    </section>
  );
}

import { Button, Divider } from '@astryxdesign/core';
import { ArrowRight, MessageCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { storeConfig } from '@/config/store.config';

const BRAND_PILLARS = [
  {
    number: '01',
    title: 'Diseño atemporal',
    body: 'Creamos piezas esenciales que trascienden las tendencias pasajeras. Menos ruido visual, mejores proporciones y detalles que se notan con el uso diario.',
  },
  {
    number: '02',
    title: 'Materiales honestos',
    body: 'Seleccionamos textiles y acabados duraderos con control de calidad en cada lote para que cada compra mantenga su forma, textura y color por más tiempo.',
  },
  {
    number: '03',
    title: 'Cercanía real',
    body: 'Despachamos a todo el país y te acompañamos antes y después de tu compra, tanto por pago online como por atención directa en WhatsApp.',
  },
];

const MILESTONES = [
  { label: 'Cobertura', value: 'Envíos a todo Colombia' },
  { label: 'Pagos', value: 'Mercado Pago & Transferencia' },
  { label: 'Origen', value: storeConfig.originCity },
];

/**
 * Página institucional `/nosotros` — Nuestra Historia (HU-12 / RF-01).
 * Construida con estética editorial limpia y parametrizada con `storeConfig`.
 */
export function AboutPage() {
  const navigate = useNavigate();

  const whatsappUrl = `https://wa.me/${storeConfig.whatsappNumber.replace(/[^\d]/g, '')}?text=${encodeURIComponent(
    `Hola ${storeConfig.storeName}, me gustaría conocer más sobre sus productos.`,
  )}`;

  return (
    <div className="space-y-16 sm:space-y-20">
      {/* Encabezado editorial */}
      <section className="overflow-hidden rounded-2xl bg-[#f5f5f3] px-6 py-14 sm:px-12 sm:py-20">
        <div className="mx-auto max-w-3xl space-y-6">
          <p className="text-[11px] font-semibold tracking-[0.2em] text-zinc-500 uppercase">
            Nuestra Historia
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-zinc-950 sm:text-5xl sm:leading-[1.08]">
            Creemos en lo esencial: bien pensado, bien hecho y sin excesos.
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-zinc-600 sm:text-base">
            {storeConfig.storeName} nace con una idea sencilla: ofrecer productos
            contemporáneos de calidad duradera con una experiencia de compra
            clara, transparente y directa en toda Colombia.
          </p>
        </div>
      </section>

      {/* Datos clave en línea limpia */}
      <section className="grid gap-6 border-y border-zinc-200 py-8 sm:grid-cols-3">
        {MILESTONES.map((item) => (
          <div key={item.label} className="space-y-1">
            <p className="text-[11px] font-semibold tracking-[0.16em] text-zinc-400 uppercase">
              {item.label}
            </p>
            <p className="text-base font-semibold text-zinc-950">
              {item.value}
            </p>
          </div>
        ))}
      </section>

      {/* Manifiesto / Relato de marca */}
      <section className="grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <p className="text-[11px] font-semibold tracking-[0.18em] text-zinc-400 uppercase">
            Cómo trabajamos
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-950">
            Calidad en cada etapa del proceso
          </h2>
        </div>

        <div className="space-y-4 text-sm leading-relaxed text-zinc-600 lg:col-span-8">
          <p>
            Cada referencia de nuestro catálogo parte de necesidades reales del
            día a día. Evitamos las colecciones desechables y apostamos por
            lotes cuidados, inventario transparente en tiempo real y precios
            claros en pesos colombianos sin sorpresas al finalizar tu compra.
          </p>
          <p>
            Queremos que comprar en línea sea tan confiable como entrar a una
            tienda física: por eso puedes elegir pagar en línea con Mercado Pago
            o coordinar transferencia directa con nuestro equipo por WhatsApp,
            siempre con seguimiento de tu pedido desde tu cuenta.
          </p>
        </div>
      </section>

      <Divider />

      {/* Pilares editoriales numerados */}
      <section className="space-y-8">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.18em] text-zinc-400 uppercase">
            Principios
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-950">
            Lo que define a {storeConfig.storeName}
          </h2>
        </div>

        <div className="grid gap-8 md:grid-cols-3">
          {BRAND_PILLARS.map((pillar) => (
            <div
              key={pillar.number}
              className="space-y-3 border-t border-zinc-200 pt-5"
            >
              <span className="font-mono text-xs text-zinc-400">
                {pillar.number}
              </span>
              <h3 className="text-base font-semibold text-zinc-950">
                {pillar.title}
              </h3>
              <p className="text-sm leading-relaxed text-zinc-600">
                {pillar.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Cierre con CTA a catálogo y contacto directo */}
      <section className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-zinc-950 px-6 py-10 text-white sm:flex-row sm:items-center sm:px-10">
        <div className="space-y-1.5">
          <h2 className="text-xl font-semibold tracking-tight text-white">
            ¿Listo para conocer la colección?
          </h2>
          <p className="text-sm text-zinc-300">
            Explora el catálogo disponible o escríbenos si tienes alguna duda de
            tallas o envíos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            label="Explorar catálogo"
            variant="secondary"
            size="md"
            icon={<ArrowRight className="h-4 w-4" />}
            onClick={() => navigate('/catalogo')}
          />
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/25 px-4 text-sm font-medium text-white transition-colors hover:bg-white/10"
          >
            <MessageCircle className="h-4 w-4" />
            <span>Escribir por WhatsApp</span>
          </a>
        </div>
      </section>
    </div>
  );
}

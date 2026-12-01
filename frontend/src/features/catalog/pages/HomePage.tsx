import { Badge, Button, Card, Divider } from '@astryxdesign/core';
import { ArrowRight, CreditCard, MessageCircle, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/features/auth/store/auth.store';

const CAPABILITIES = [
  {
    icon: CreditCard,
    title: 'Mercado Pago Checkout Pro',
    description:
      'Tarjetas, PSE y efectivo con verificación criptográfica de Webhooks e idempotencia.',
  },
  {
    icon: MessageCircle,
    title: 'Cierre asistido por WhatsApp',
    description:
      'Transferencia bancaria directa (Bancolombia, Nequi, Daviplata) con 0% comisión de pasarela.',
  },
  {
    icon: ShieldCheck,
    title: 'Stock ACID en tiempo real',
    description:
      'Inventario respaldado en PostgreSQL 16 con transacciones atómicas y precios 100% en servidor.',
  },
];

const FEATURED_PREVIEW = [
  {
    name: 'Camiseta Esencial Algodón',
    category: 'Camisetas',
    basePrice: '$ 85.000',
    finalPrice: '$ 72.250',
    discount: '-15%',
    variants: 'Negro M · Negro L · Blanco M',
  },
  {
    name: 'Gorra Clásica Horizon',
    category: 'Accesorios',
    basePrice: null,
    finalPrice: '$ 65.000',
    discount: null,
    variants: 'Negro · Talla Única',
  },
];

/** Portada de referencia con identidad Horizon construida sobre Meta Astryx. */
export function HomePage() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);

  return (
    <div className="space-y-16">
      {/* Hero editorial Horizon */}
      <section className="relative overflow-hidden rounded-2xl bg-black px-6 py-14 text-white sm:px-12 sm:py-20">
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              'radial-gradient(circle at 85% 20%, #2563eb 0%, transparent 45%)',
          }}
        />

        <div className="relative z-10 grid items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium tracking-wider text-zinc-200 uppercase">
              <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
              Horizon Commerce Core · Sprint 1
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-5xl sm:leading-[1.1]">
              Diseño limpio, cobros seguros y ventas directas sin fricción.
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-zinc-300 sm:text-base">
              Plantilla base de comercio electrónico construida sobre{' '}
              <span className="font-semibold text-white">Meta Astryx</span>,
              React 19 y PostgreSQL ACID. Pensada para lanzar marcas modernas en
              Colombia en tiempo récord.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Button
                label={user ? 'Ir a mi cuenta' : 'Crear cuenta de prueba'}
                variant="secondary"
                size="lg"
                icon={<ArrowRight className="h-4 w-4" />}
                onClick={() =>
                  navigate(
                    user
                      ? user.role === 'ADMIN'
                        ? '/admin'
                        : '/mis-pedidos'
                      : '/registro',
                  )
                }
              />
              {!user ? (
                <Button
                  label="Iniciar sesión"
                  variant="ghost"
                  size="lg"
                  className="!text-white hover:!bg-white/10"
                  onClick={() => navigate('/login')}
                />
              ) : null}
            </div>
          </div>

          <div className="hidden justify-end lg:col-span-4 lg:flex">
            <div className="rounded-2xl border border-white/15 bg-white/5 p-6 backdrop-blur-sm">
              <img
                src="/horizon-logo.jpg"
                alt="Horizon Logo"
                className="h-36 w-36 rounded-xl object-cover shadow-2xl"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Pilares técnicos en Astryx Cards */}
      <section className="space-y-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold tracking-[0.16em] text-blue-600 uppercase">
              Arquitectura del Núcleo
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-zinc-950">
              Listo para producción desde el día uno
            </h2>
          </div>
          <Badge label="Meta Astryx UI" variant="neutral" />
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {CAPABILITIES.map(({ icon: Icon, title, description }) => (
            <Card key={title} elevation="low" padding={5}>
              <div className="space-y-3">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-zinc-950 text-white">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-semibold text-zinc-950">{title}</h3>
                <p className="text-sm leading-relaxed text-zinc-600">
                  {description}
                </p>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <Divider />

      {/* Vista previa del catálogo seed */}
      <section className="space-y-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold tracking-[0.16em] text-zinc-500 uppercase">
              Catálogo Demo (Seed PostgreSQL)
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-zinc-950">
              Esenciales Horizon
            </h2>
          </div>
          <Badge label="Catálogo completo en HU-10" variant="neutral" />
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          {FEATURED_PREVIEW.map((item) => (
            <Card key={item.name} elevation="low" padding={5}>
              <div className="flex h-full flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium tracking-wider text-zinc-500 uppercase">
                      {item.category}
                    </span>
                    {item.discount ? (
                      <Badge label={item.discount} variant="success" />
                    ) : null}
                  </div>
                  <h3 className="text-lg font-semibold text-zinc-950">
                    {item.name}
                  </h3>
                  <p className="text-xs text-zinc-500">{item.variants}</p>
                </div>

                <div className="flex items-baseline gap-2.5 pt-2">
                  <span className="text-xl font-bold text-zinc-950">
                    {item.finalPrice} COP
                  </span>
                  {item.basePrice ? (
                    <span className="text-sm text-zinc-400 line-through">
                      {item.basePrice}
                    </span>
                  ) : null}
                </div>
              </div>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}

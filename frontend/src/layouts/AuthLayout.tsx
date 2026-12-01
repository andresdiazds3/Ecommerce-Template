import { Badge, Card } from '@astryxdesign/core';
import { Link, Outlet } from 'react-router-dom';
import { BrandMark } from '@/shared/components/ui/BrandMark';

/**
 * Layout editorial dividido para flujos de autenticación de Horizon.
 * En escritorio muestra el panel de marca en negro puro; en móvil se apila limpio.
 */
export function AuthLayout() {
  return (
    <div className="grid min-h-screen grid-cols-1 bg-zinc-50 lg:grid-cols-12">
      {/* Panel editorial izquierdo — Identidad Horizon */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-black p-12 text-white lg:col-span-5 lg:flex">
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 20%, #2563eb 0%, transparent 45%), linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)',
            backgroundSize: '100% 100%, 40px 40px, 40px 40px',
          }}
        />

        <div className="relative z-10">
          <BrandMark inverted showTagline />
        </div>

        <div className="relative z-10 space-y-5">
          <Badge label="Acceso Seguro · RBAC" variant="neutral" />
          <h2 className="text-3xl font-semibold tracking-tight text-white">
            Control total de tus compras y pedidos en un solo lugar.
          </h2>
          <p className="max-w-sm text-sm leading-relaxed text-zinc-400">
            Verifica tu correo para vincular automáticamente tus compras previas como invitado y seguir cada envío en tiempo real.
          </p>
        </div>

        <p className="relative z-10 text-xs text-zinc-500">
          Horizon Commerce Core · Arquitectura Modular
        </p>
      </aside>

      {/* Panel derecho — Formulario en Card de Astryx */}
      <div className="flex flex-col items-center justify-center px-4 py-10 sm:px-8 lg:col-span-7">
        <div className="mb-6 lg:hidden">
          <BrandMark showTagline />
        </div>

        <div className="w-full max-w-md">
          <Card elevation="low" padding={6} width="100%">
            <Outlet />
          </Card>
        </div>

        <Link
          to="/"
          className="mt-6 text-xs font-medium text-zinc-500 transition-colors hover:text-zinc-950"
        >
          ← Volver a la tienda
        </Link>
      </div>
    </div>
  );
}

import { Card } from '@astryxdesign/core';
import { Link, Outlet } from 'react-router-dom';
import { BrandMark } from '@/shared/components/ui/BrandMark';
import { HorizonMarkSvg } from '@/shared/components/ui/HorizonMarkSvg';

/**
 * Layout editorial dividido para flujos de autenticación de Horizon.
 * En escritorio muestra el panel de marca en negro puro; en móvil se apila limpio.
 */
export function AuthLayout() {
  return (
    <div className="grid min-h-screen grid-cols-1 bg-zinc-50 lg:grid-cols-12">
      {/* Panel editorial izquierdo — Identidad Horizon monocromática */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-black p-12 text-white lg:col-span-5 lg:flex">
        <div
          className="hz-hero-grid pointer-events-none absolute inset-0 opacity-60"
          aria-hidden="true"
        />
        <HorizonMarkSvg
          outlineOnly
          className="pointer-events-none absolute -right-16 top-1/2 h-[380px] w-[380px] -translate-y-1/2 text-white/[0.07]"
        />

        <div className="relative z-10">
          <BrandMark inverted showTagline />
        </div>

        <div className="relative z-10 space-y-5">
          <span className="inline-flex items-center gap-2 border border-white/20 px-2.5 py-1 font-mono text-[10px] tracking-[0.18em] text-zinc-300 uppercase">
            <span className="h-1.5 w-1.5 bg-white" />
            Acceso Seguro · RBAC
          </span>
          <h2 className="text-3xl font-semibold tracking-tight text-white">
            Control total de tus compras y pedidos en un solo lugar.
          </h2>
          <p className="max-w-sm text-sm leading-relaxed text-zinc-400">
            Verifica tu correo para vincular automáticamente tus compras previas como invitado y seguir cada envío en tiempo real.
          </p>
        </div>

        <p className="relative z-10 font-mono text-[11px] tracking-[0.12em] text-zinc-500 uppercase">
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

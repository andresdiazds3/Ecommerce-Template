import { Link, Outlet } from 'react-router-dom';
import { storeConfig } from '@/config/store.config';

/**
 * Layout público base del escaparate (Header + contenido dinámico + Footer).
 */
export function StoreLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Link to="/" className="text-lg font-bold tracking-tight text-slate-900">
            {storeConfig.storeName}
          </Link>

          <nav className="flex items-center gap-6 text-sm font-medium text-slate-600">
            <Link to="/" className="transition-colors hover:text-slate-900">
              Inicio
            </Link>
            <Link to="/catalogo" className="transition-colors hover:text-slate-900">
              Catálogo
            </Link>
            <Link to="/nosotros" className="transition-colors hover:text-slate-900">
              Nuestra Historia
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-slate-50 py-6 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} {storeConfig.storeName} · Impulsado por Horizon Commerce Core
      </footer>
    </div>
  );
}

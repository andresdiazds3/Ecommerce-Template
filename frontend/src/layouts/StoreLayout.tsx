import { Badge, Button } from '@astryxdesign/core';
import { LogOut, ShieldCheck, ShoppingBag } from 'lucide-react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { storeConfig } from '@/config/store.config';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { BrandMark } from '@/shared/components/ui/BrandMark';

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `text-sm font-medium transition-colors ${
    isActive ? 'text-zinc-950' : 'text-zinc-500 hover:text-zinc-950'
  }`;

/**
 * Layout público de Horizon Commerce Core (Header arquitectónico + contenido + Footer).
 */
export function StoreLayout() {
  const { user, clearSession } = useAuthStore();
  const navigate = useNavigate();

  function handleLogout() {
    clearSession();
    navigate('/');
  }

  return (
    <div className="flex min-h-screen flex-col bg-white text-zinc-950">
      {/* Barra superior de anuncio minimalista */}
      <div className="bg-black px-4 py-2 text-center text-[11px] font-medium tracking-[0.14em] text-zinc-200 uppercase">
        Envíos a toda Colombia · Pago con Mercado Pago o Transferencia Directa por WhatsApp
      </div>

      <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
          <BrandMark showTagline />

          <nav className="hidden items-center gap-7 md:flex">
            <NavLink to="/" end className={navLinkClass}>
              Inicio
            </NavLink>
            <NavLink to="/catalogo" className={navLinkClass}>
              Catálogo
            </NavLink>
            <NavLink to="/nosotros" className={navLinkClass}>
              Nuestra Historia
            </NavLink>
          </nav>

          <div className="flex items-center gap-2.5">
            {user ? (
              <>
                {user.role === 'ADMIN' ? (
                  <Button
                    label="Admin"
                    variant="secondary"
                    size="sm"
                    icon={<ShieldCheck className="h-4 w-4" />}
                    onClick={() => navigate('/admin')}
                  />
                ) : (
                  <Button
                    label={user.emailVerified ? 'Mis Pedidos' : 'Verificar correo'}
                    variant="secondary"
                    size="sm"
                    icon={<ShoppingBag className="h-4 w-4" />}
                    onClick={() =>
                      navigate(
                        user.emailVerified ? '/mis-pedidos' : '/verificar-correo',
                      )
                    }
                  />
                )}
                <Button
                  label="Salir"
                  variant="ghost"
                  size="sm"
                  icon={<LogOut className="h-4 w-4" />}
                  isIconOnly
                  onClick={handleLogout}
                />
              </>
            ) : (
              <>
                <Button
                  label="Ingresar"
                  variant="ghost"
                  size="sm"
                  onClick={() => navigate('/login')}
                />
                <Button
                  label="Crear cuenta"
                  variant="primary"
                  size="sm"
                  onClick={() => navigate('/registro')}
                />
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:py-14">
        <Outlet />
      </main>

      <footer className="border-t border-zinc-200 bg-zinc-950 text-zinc-300">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <BrandMark inverted size="sm" showTagline />
            <p className="max-w-sm text-xs leading-relaxed text-zinc-400">
              Arquitectura modular de comercio electrónico con integridad transaccional y doble embudo de conversión.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs text-zinc-400">
            <Link to="/catalogo" className="hover:text-white">
              Catálogo
            </Link>
            <Link to="/nosotros" className="hover:text-white">
              Nuestra Historia
            </Link>
            <Link to="/login" className="hover:text-white">
              Mi Cuenta
            </Link>
            <Badge label="COP · Colombia" variant="neutral" />
          </div>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-[11px] text-zinc-500">
          © {new Date().getFullYear()} {storeConfig.storeName} · Horizon Software &amp; Digital Solutions
        </div>
      </footer>
    </div>
  );
}

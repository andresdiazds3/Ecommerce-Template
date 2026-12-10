import { Button } from '@astryxdesign/core';
import {
  ArrowRight,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  ShoppingBag,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { storeConfig } from '@/config/store.config';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { CartDrawer } from '@/features/cart/components/CartDrawer';
import { useCartStore } from '@/features/cart/store/cart.store';
import { BrandMark } from '@/shared/components/ui/BrandMark';

const NAV_LINKS = [
  { to: '/', label: 'Inicio', key: 'home' },
  { to: '/catalogo', label: 'Catálogo', key: 'catalog' },
  { to: '/catalogo?onSale=true', label: 'Ofertas', key: 'offers' },
  { to: '/nosotros', label: 'Nuestra Historia', key: 'about' },
] as const;

type NavKey = (typeof NAV_LINKS)[number]['key'];

function isNavItemActive(
  key: NavKey,
  pathname: string,
  search: string,
): boolean {
  const isOnSale = new URLSearchParams(search).get('onSale') === 'true';
  switch (key) {
    case 'home':
      return pathname === '/';
    case 'catalog':
      return pathname === '/catalogo' && !isOnSale;
    case 'offers':
      return pathname === '/catalogo' && isOnSale;
    case 'about':
      return pathname.startsWith('/nosotros');
  }
}

const getNavLinkClass = (darkHeader: boolean, isActive: boolean) =>
  `relative py-1 text-[13px] font-medium tracking-wide transition-colors ${
    darkHeader
      ? isActive
        ? 'text-white after:absolute after:inset-x-0 after:-bottom-[1.2rem] after:h-[1.5px] after:bg-white'
        : 'text-zinc-400 hover:text-white'
      : isActive
        ? 'text-zinc-950 after:absolute after:inset-x-0 after:-bottom-[1.2rem] after:h-[1.5px] after:bg-zinc-950'
        : 'text-zinc-500 hover:text-zinc-950'
  }`;

/**
 * Layout público editorial de Horizon Commerce Core (mobile-first 360px+).
 */
export function StoreLayout() {
  const { user, clearSession } = useAuthStore();
  const cartCount = useCartStore((state) =>
    state.items.reduce((sum, item) => sum + item.quantity, 0),
  );
  const openCartDrawer = useCartStore((state) => state.openDrawer);
  const navigate = useNavigate();
  const location = useLocation();
  const isHome = location.pathname === '/';
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  function handleLogout() {
    clearSession();
    setMobileMenuOpen(false);
    navigate('/');
  }

  return (
    <div
      className={`flex min-h-screen flex-col ${
        isHome ? 'bg-black text-zinc-950' : 'bg-white text-zinc-950'
      }`}
    >
      {/* Barra superior minimalista */}
      <div
        className={`px-4 py-2 text-center font-mono text-[10px] font-medium tracking-[0.18em] uppercase ${
          isHome
            ? 'border-b border-white/10 bg-black text-zinc-400'
            : 'bg-zinc-950 text-zinc-200'
        }`}
      >
        Envíos a toda Colombia · Mercado Pago o Transferencia Directa
      </div>

      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-md transition-colors ${
          isHome
            ? 'border-white/10 bg-black/90 text-white'
            : 'border-zinc-200/70 bg-white/95 text-zinc-950'
        }`}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Cerrar menú' : 'Abrir menú'}
              onClick={() => setMobileMenuOpen((open) => !open)}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-md md:hidden ${
                isHome
                  ? 'text-zinc-200 hover:bg-white/10'
                  : 'text-zinc-700 hover:bg-zinc-100'
              }`}
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
            <BrandMark inverted={isHome} />
          </div>

          <nav className="hidden items-center gap-8 md:flex">
            {NAV_LINKS.map((item) => {
              const active = isNavItemActive(
                item.key,
                location.pathname,
                location.search,
              );
              return (
                <Link
                  key={item.key}
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  className={getNavLinkClass(isHome, active)}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <Button
              label="Buscar en catálogo"
              variant="ghost"
              size="sm"
              icon={<Search className="h-4 w-4" />}
              isIconOnly
              className={isHome ? '!text-zinc-200 hover:!bg-white/10' : undefined}
              onClick={() => navigate('/catalogo')}
            />

            <button
              type="button"
              aria-label={`Abrir bolsa de compras (${cartCount})`}
              onClick={openCartDrawer}
              className={`relative inline-flex h-9 w-9 items-center justify-center rounded-md transition-colors ${
                isHome
                  ? 'text-zinc-200 hover:bg-white/10'
                  : 'text-zinc-800 hover:bg-zinc-100'
              }`}
            >
              <ShoppingBag className="h-4 w-4" />
              {cartCount > 0 ? (
                <span
                  className={`absolute -right-0.5 -top-0.5 flex h-4 min-w-[1rem] items-center justify-center rounded-[2px] px-1 font-mono text-[10px] font-semibold ${
                    isHome ? 'bg-white text-black' : 'bg-zinc-950 text-white'
                  }`}
                >
                  {cartCount > 99 ? '99+' : cartCount}
                </span>
              ) : null}
            </button>

            {user ? (
              <>
                {user.role === 'ADMIN' ? (
                  <Button
                    label="Admin"
                    variant="secondary"
                    size="sm"
                    icon={<ShieldCheck className="h-4 w-4" />}
                    className={
                      isHome
                        ? '!border-white/25 !bg-white/10 !text-white hover:!bg-white/20'
                        : undefined
                    }
                    onClick={() => navigate('/admin')}
                  />
                ) : null}
                <Button
                  label={
                    user.emailVerified ? 'Mis Pedidos' : 'Verificar correo'
                  }
                  variant="ghost"
                  size="sm"
                  icon={<ShoppingBag className="h-4 w-4" />}
                  className={
                    isHome
                      ? 'hidden !text-zinc-200 hover:!bg-white/10 sm:inline-flex'
                      : 'hidden sm:inline-flex'
                  }
                  onClick={() =>
                    navigate(
                      user.emailVerified ? '/mis-pedidos' : '/verificar-correo',
                    )
                  }
                />
                <Button
                  label="Cerrar sesión"
                  variant="ghost"
                  size="sm"
                  icon={<LogOut className="h-4 w-4" />}
                  isIconOnly
                  className={isHome ? '!text-zinc-200 hover:!bg-white/10' : undefined}
                  onClick={handleLogout}
                />
              </>
            ) : (
              <>
                <Button
                  label="Ingresar"
                  variant="ghost"
                  size="sm"
                  className={isHome ? '!text-zinc-200 hover:!bg-white/10' : undefined}
                  onClick={() => navigate('/login')}
                />
                <Button
                  label="Crear cuenta"
                  variant="primary"
                  size="sm"
                  className={
                    isHome
                      ? 'hidden !bg-white !text-black hover:!bg-zinc-200 sm:inline-flex'
                      : 'hidden sm:inline-flex'
                  }
                  onClick={() => navigate('/registro')}
                />
              </>
            )}
          </div>
        </div>

        {/* Navegación móvil desplegable (360px+) */}
        {mobileMenuOpen ? (
          <div
            className={`border-t px-4 py-4 md:hidden ${
              isHome
                ? 'border-white/10 bg-black text-white'
                : 'border-zinc-200 bg-white text-zinc-900'
            }`}
          >
            <nav className="flex flex-col gap-1">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between rounded-[4px] px-3 py-2.5 text-sm font-medium ${
                    isHome
                      ? 'text-zinc-100 hover:bg-white/10'
                      : 'text-zinc-900 hover:bg-zinc-100'
                  }`}
                >
                  <span>{item.label}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-zinc-400" />
                </Link>
              ))}
              {user ? (
                <Link
                  to={
                    user.emailVerified ? '/mis-pedidos' : '/verificar-correo'
                  }
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between rounded-[4px] px-3 py-2.5 text-sm font-medium ${
                    isHome
                      ? 'text-zinc-100 hover:bg-white/10'
                      : 'text-zinc-900 hover:bg-zinc-100'
                  }`}
                >
                  <span>
                    {user.emailVerified ? 'Mis Pedidos' : 'Verificar correo'}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-zinc-400" />
                </Link>
              ) : (
                <Link
                  to="/registro"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`mt-2 rounded-[4px] px-3 py-2.5 text-center text-sm font-medium ${
                    isHome ? 'bg-white text-black' : 'bg-zinc-950 text-white'
                  }`}
                >
                  Crear cuenta
                </Link>
              )}
            </nav>
          </div>
        ) : null}
      </header>

      <main
        className={
          isHome
            ? 'w-full flex-1'
            : 'mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8'
        }
      >
        <Outlet />
      </main>

      <footer className="relative z-20 border-t border-zinc-200 bg-[#fafaf9] text-zinc-600">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:grid-cols-12 sm:px-6 lg:px-8">
          <div className="space-y-3 sm:col-span-5">
            <BrandMark size="sm" />
            <p className="max-w-xs text-xs leading-relaxed text-zinc-500">
              Prendas y esenciales contemporáneos diseñados en Colombia. Calidad
              en cada detalle y envíos seguros a todo el país.
            </p>
          </div>

          <div className="space-y-2.5 sm:col-span-3">
            <p className="text-[11px] font-semibold tracking-[0.14em] text-zinc-950 uppercase">
              Tienda
            </p>
            <ul className="space-y-2 text-xs">
              <li>
                <Link to="/catalogo" className="hover:text-zinc-950">
                  Ver todo el catálogo
                </Link>
              </li>
              <li>
                <Link
                  to="/catalogo?onSale=true"
                  className="hover:text-zinc-950"
                >
                  Ofertas de temporada
                </Link>
              </li>
              <li>
                <Link to="/nosotros" className="hover:text-zinc-950">
                  Nuestra Historia
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5 sm:col-span-4">
            <p className="text-[11px] font-semibold tracking-[0.14em] text-zinc-950 uppercase">
              Clientes
            </p>
            <ul className="space-y-2 text-xs">
              <li>
                <Link to="/mis-pedidos" className="hover:text-zinc-950">
                  Mis Pedidos
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-zinc-950">
                  Iniciar sesión
                </Link>
              </li>
              <li className="text-zinc-400">
                Precios en COP · Envíos nacionales
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-zinc-200/80 py-4 text-center text-[11px] text-zinc-400">
          © {new Date().getFullYear()} {storeConfig.storeName} · Todos los
          derechos reservados
        </div>
      </footer>
      <CartDrawer />
    </div>
  );
}

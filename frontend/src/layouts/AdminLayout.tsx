import { Button } from '@astryxdesign/core';
import {
  FolderTree,
  LogOut,
  Package,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Store,
} from 'lucide-react';
import { useEffect } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useStoreSettingsStore } from '@/features/admin/settings/store/storeSettings.store';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { BrandMark } from '@/shared/components/ui/BrandMark';

const ADMIN_NAV_ITEMS = [
  { to: '/admin/usuarios', label: 'Administradores', icon: ShieldCheck },
  { to: '/admin/categorias', label: 'Categorías', icon: FolderTree },
  { to: '/admin/productos', label: 'Productos', icon: Package },
  { to: '/admin/pedidos', label: 'Pedidos', icon: ShoppingCart },
  { to: '/admin/configuracion', label: 'Configuración', icon: Settings },
];

/**
 * Layout privado del panel administrativo de Horizon.
 * Barra lateral oscura en escritorio y navegación compacta horizontal en móvil (360px+).
 */
export function AdminLayout() {
  const { user, clearSession } = useAuthStore();
  const enableCategories = useStoreSettingsStore(
    (state) => state.enableCategories,
  );
  const loadStoreSettings = useStoreSettingsStore((state) => state.load);
  const navigate = useNavigate();

  useEffect(() => {
    void loadStoreSettings();
  }, [loadStoreSettings]);

  const visibleNavItems = enableCategories
    ? ADMIN_NAV_ITEMS
    : ADMIN_NAV_ITEMS.filter((item) => item.to !== '/admin/categorias');

  function handleLogout() {
    clearSession();
    navigate('/login', { replace: true });
  }

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 text-zinc-950 lg:flex-row">
      {/* Sidebar escritorio */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-zinc-900 bg-black p-6 text-white lg:flex">
        <div className="space-y-8">
          <div className="space-y-3 border-b border-white/10 pb-5">
            <BrandMark inverted size="sm" showTagline />
            <p className="font-mono text-[10px] tracking-[0.2em] text-zinc-400 uppercase">
              ADMIN // CONTROL PANEL
            </p>
          </div>

          <nav className="space-y-1">
            {visibleNavItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-[4px] border px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'border-white bg-white text-black'
                      : 'border-transparent text-zinc-400 hover:border-white/15 hover:bg-white/[0.05] hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="space-y-3 border-t border-white/10 pt-5">
          {user ? (
            <div className="truncate text-xs">
              <p className="truncate font-semibold text-white">{user.fullName}</p>
              <p className="truncate text-zinc-400">{user.email}</p>
            </div>
          ) : null}

          <div className="flex flex-col gap-2">
            <Button
              label="Ver tienda"
              variant="ghost"
              size="sm"
              width="100%"
              icon={<Store className="h-4 w-4" />}
              className="!justify-start !text-zinc-300 hover:!bg-white/10 hover:!text-white"
              onClick={() => navigate('/')}
            />
            <Button
              label="Cerrar sesión"
              variant="ghost"
              size="sm"
              width="100%"
              icon={<LogOut className="h-4 w-4" />}
              className="!justify-start !text-zinc-400 hover:!bg-white/10 hover:!text-white"
              onClick={handleLogout}
            />
          </div>
        </div>
      </aside>

      {/* Header móvil */}
      <header className="border-b border-zinc-200 bg-black px-4 py-3 text-white lg:hidden">
        <div className="flex items-center justify-between gap-2">
          <BrandMark inverted size="sm" />
          <div className="flex items-center gap-2">
            <Button
              label="Tienda"
              variant="ghost"
              size="sm"
              icon={<Store className="h-4 w-4" />}
              isIconOnly
              className="!text-white hover:!bg-white/10"
              onClick={() => navigate('/')}
            />
            <Button
              label="Salir"
              variant="ghost"
              size="sm"
              icon={<LogOut className="h-4 w-4" />}
              isIconOnly
              className="!text-white hover:!bg-white/10"
              onClick={handleLogout}
            />
          </div>
        </div>

        <nav className="mt-3 flex flex-wrap gap-1.5">
          {visibleNavItems.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `rounded-[3px] border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  isActive
                    ? 'border-white bg-white text-black'
                    : 'border-white/15 bg-transparent text-zinc-300 hover:border-white/40 hover:text-white'
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </header>

      {/* Área principal */}
      <main className="flex-1 px-4 py-8 sm:px-8 lg:px-10">
        <div className="mx-auto max-w-6xl">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

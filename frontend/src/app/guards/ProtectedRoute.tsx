import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/features/auth/store/auth.store';

interface ProtectedRouteProps {
  requireVerifiedEmail?: boolean;
}

/**
 * Guardia para rutas autenticadas de compradores.
 * Opcionalmente exige correo verificado (necesario para 'Mis Pedidos' en HU-14).
 */
export function ProtectedRoute({
  requireVerifiedEmail = false,
}: ProtectedRouteProps) {
  const { user, isHydrating } = useAuthStore();
  const location = useLocation();

  if (isHydrating) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-slate-500">
        Verificando sesión...
      </div>
    );
  }

  if (!user) {
    return (
      <Navigate to="/login" replace state={{ from: location.pathname }} />
    );
  }

  if (requireVerifiedEmail && !user.emailVerified) {
    return (
      <Navigate
        to="/verificar-correo"
        replace
        state={{ email: user.email }}
      />
    );
  }

  return <Outlet />;
}

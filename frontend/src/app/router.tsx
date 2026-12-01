import { createBrowserRouter } from 'react-router-dom';
import { NotFoundPage } from '@/app/NotFoundPage';
import { AdminRoute } from '@/app/guards/AdminRoute';
import { ProtectedRoute } from '@/app/guards/ProtectedRoute';
import { ForgotPasswordPage } from '@/features/auth/pages/ForgotPasswordPage';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { RegisterPage } from '@/features/auth/pages/RegisterPage';
import { ResetPasswordPage } from '@/features/auth/pages/ResetPasswordPage';
import { VerifyEmailPage } from '@/features/auth/pages/VerifyEmailPage';
import { HomePage } from '@/features/catalog/pages/HomePage';
import { AuthLayout } from '@/layouts/AuthLayout';
import { StoreLayout } from '@/layouts/StoreLayout';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <StoreLayout />,
    children: [
      { index: true, element: <HomePage /> },
      {
        element: <ProtectedRoute requireVerifiedEmail />,
        children: [
          {
            path: 'mis-pedidos',
            element: (
              <div className="py-8 text-center text-sm text-slate-600">
                Portal Mis Pedidos — disponible en HU-14.
              </div>
            ),
          },
        ],
      },
      {
        element: <AdminRoute />,
        children: [
          {
            path: 'admin',
            element: (
              <div className="py-8 text-center text-sm text-slate-600">
                Panel Administrativo — disponible en Sprint 1–2.
              </div>
            ),
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    element: <AuthLayout />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/registro', element: <RegisterPage /> },
      { path: '/verificar-correo', element: <VerifyEmailPage /> },
      { path: '/olvide-contrasena', element: <ForgotPasswordPage /> },
      { path: '/reset-password', element: <ResetPasswordPage /> },
    ],
  },
]);

import { createBrowserRouter, Navigate } from 'react-router-dom';
import { NotFoundPage } from '@/app/NotFoundPage';
import { AdminRoute } from '@/app/guards/AdminRoute';
import { ProtectedRoute } from '@/app/guards/ProtectedRoute';
import { AboutPage } from '@/features/about/pages/AboutPage';
import { AdminCategoriesPage } from '@/features/admin/categories/pages/AdminCategoriesPage';
import { AdminProductsPage } from '@/features/admin/products/pages/AdminProductsPage';
import { AdminSettingsPage } from '@/features/admin/settings/pages/AdminSettingsPage';
import { AdminUsersPage } from '@/features/admin/users/pages/AdminUsersPage';
import { ForgotPasswordPage } from '@/features/auth/pages/ForgotPasswordPage';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { RegisterPage } from '@/features/auth/pages/RegisterPage';
import { ResetPasswordPage } from '@/features/auth/pages/ResetPasswordPage';
import { VerifyEmailPage } from '@/features/auth/pages/VerifyEmailPage';
import { CartPage } from '@/features/cart/pages/CartPage';
import { CatalogPage } from '@/features/catalog/pages/CatalogPage';
import { HomePage } from '@/features/catalog/pages/HomePage';
import { ProductDetailPage } from '@/features/catalog/pages/ProductDetailPage';
import { BankTransferConfirmationPage } from '@/features/checkout/pages/BankTransferConfirmationPage';
import { CheckoutPage } from '@/features/checkout/pages/CheckoutPage';
import { CheckoutResultPage } from '@/features/checkout/pages/CheckoutResultPage';
import { MyOrdersPage } from '@/features/orders/pages/MyOrdersPage';
import { AdminLayout } from '@/layouts/AdminLayout';
import { AuthLayout } from '@/layouts/AuthLayout';
import { StoreLayout } from '@/layouts/StoreLayout';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <StoreLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'catalogo', element: <CatalogPage /> },
      { path: 'producto/:slug', element: <ProductDetailPage /> },
      { path: 'nosotros', element: <AboutPage /> },
      { path: 'carrito', element: <CartPage /> },
      { path: 'checkout', element: <CheckoutPage /> },
      {
        path: 'checkout/transferencia',
        element: <BankTransferConfirmationPage />,
      },
      { path: 'checkout/resultado', element: <CheckoutResultPage /> },
      {
        path: 'checkout/exito',
        element: <CheckoutResultPage forcedStatus="success" />,
      },
      {
        path: 'checkout/pendiente',
        element: <CheckoutResultPage forcedStatus="pending" />,
      },
      {
        path: 'checkout/error',
        element: <CheckoutResultPage forcedStatus="failure" />,
      },
      {
        element: <ProtectedRoute requireVerifiedEmail />,
        children: [
          {
            path: 'mis-pedidos',
            element: <MyOrdersPage />,
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    path: '/admin',
    element: <AdminRoute />,
    children: [
      {
        element: <AdminLayout />,
        children: [
          { index: true, element: <Navigate to="/admin/usuarios" replace /> },
          { path: 'usuarios', element: <AdminUsersPage /> },
          { path: 'categorias', element: <AdminCategoriesPage /> },
          { path: 'productos', element: <AdminProductsPage /> },
          {
            path: 'pedidos',
            element: (
              <div className="py-8 text-center text-sm text-zinc-600">
                Gestión de Pedidos — disponible en HU-20.
              </div>
            ),
          },
          { path: 'configuracion', element: <AdminSettingsPage /> },
        ],
      },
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

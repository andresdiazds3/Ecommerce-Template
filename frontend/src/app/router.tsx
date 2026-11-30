import { createBrowserRouter } from 'react-router-dom';
import { NotFoundPage } from '@/app/NotFoundPage';
import { HomePage } from '@/features/catalog/pages/HomePage';
import { StoreLayout } from '@/layouts/StoreLayout';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <StoreLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);

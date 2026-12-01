import { LayerProvider, Theme } from '@astryxdesign/core';
import { neutralTheme } from '@astryxdesign/theme-neutral/built';
import { useEffect } from 'react';
import { RouterProvider } from 'react-router-dom';
import { router } from '@/app/router';
import { useAuthStore } from '@/features/auth/store/auth.store';

export function App() {
  const hydrateSession = useAuthStore((state) => state.hydrateSession);

  useEffect(() => {
    void hydrateSession();
  }, [hydrateSession]);

  return (
    <Theme theme={neutralTheme} mode="light">
      <LayerProvider>
        <RouterProvider router={router} />
      </LayerProvider>
    </Theme>
  );
}

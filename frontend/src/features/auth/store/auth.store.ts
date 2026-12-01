import { create } from 'zustand';
import { authApi } from '@/features/auth/api/auth.api';
import type { AuthUser } from '@/features/auth/dto/auth.dto';
import { AUTH_TOKEN_KEY } from '@/shared/api/httpClient';

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  isHydrating: boolean;
  setSession: (user: AuthUser, token: string) => void;
  clearSession: () => void;
  hydrateSession: () => Promise<void>;
}

/**
 * Store global de autenticación.
 * Mantiene sincronizado el JWT en localStorage y valida la sesión vigente contra `/api/auth/me`.
 */
export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  token: localStorage.getItem(AUTH_TOKEN_KEY),
  isHydrating: Boolean(localStorage.getItem(AUTH_TOKEN_KEY)),

  setSession: (user, token) => {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
    set({ user, token, isHydrating: false });
  },

  clearSession: () => {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    set({ user: null, token: null, isHydrating: false });
  },

  hydrateSession: async () => {
    const currentToken = get().token;
    if (!currentToken) {
      set({ isHydrating: false });
      return;
    }

    try {
      const user = await authApi.me();
      set({ user, isHydrating: false });
    } catch {
      localStorage.removeItem(AUTH_TOKEN_KEY);
      set({ user: null, token: null, isHydrating: false });
    }
  },
}));

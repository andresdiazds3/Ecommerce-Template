import axios from 'axios';
import { storeConfig } from '@/config/store.config';

const AUTH_TOKEN_KEY = 'horizon_auth_token';

/**
 * Cliente HTTP compartido para consumir la API REST del backend.
 * Adjunta automáticamente el token JWT cuando existe una sesión activa.
 */
export const httpClient = axios.create({
  baseURL: storeConfig.apiUrl,
  timeout: 15_000,
  headers: {
    'Content-Type': 'application/json',
  },
});

httpClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(AUTH_TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  // Permite que el navegador genere el boundary correcto en subidas multipart (FormData)
  if (config.data instanceof FormData) {
    config.headers.delete('Content-Type');
  }
  return config;
});

export { AUTH_TOKEN_KEY };

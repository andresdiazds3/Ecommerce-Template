import axios from 'axios';
import { httpClient } from '@/shared/api/httpClient';
import type {
  AuthResponseData,
  AuthUser,
  LoginFormValues,
  RegisterFormValues,
  VerifyEmailFormValues,
} from '@/features/auth/dto/auth.dto';

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
}

/** Extrae un mensaje legible desde respuestas de error estándar de la API. */
export function extractApiErrorMessage(
  error: unknown,
  fallback = 'Ocurrió un error inesperado. Intenta de nuevo.',
): string {
  if (axios.isAxiosError(error)) {
    const apiMessage = error.response?.data?.error?.message;
    if (typeof apiMessage === 'string' && apiMessage.trim().length > 0) {
      return apiMessage;
    }
  }
  return fallback;
}

export const authApi = {
  async register(payload: RegisterFormValues): Promise<AuthResponseData> {
    const cleanPayload = {
      ...payload,
      phone: payload.phone ? payload.phone : undefined,
    };
    const { data } = await httpClient.post<ApiEnvelope<AuthResponseData>>(
      '/api/auth/register',
      cleanPayload,
    );
    return data.data;
  },

  async verifyEmail(payload: VerifyEmailFormValues): Promise<AuthResponseData> {
    const { data } = await httpClient.post<ApiEnvelope<AuthResponseData>>(
      '/api/auth/verify-email',
      payload,
    );
    return data.data;
  },

  async resendCode(email: string): Promise<{ message: string }> {
    const { data } = await httpClient.post<ApiEnvelope<{ message: string }>>(
      '/api/auth/resend-code',
      { email },
    );
    return data.data;
  },

  async login(payload: LoginFormValues): Promise<AuthResponseData> {
    const { data } = await httpClient.post<ApiEnvelope<AuthResponseData>>(
      '/api/auth/login',
      payload,
    );
    return data.data;
  },

  async forgotPassword(email: string): Promise<{ message: string }> {
    const { data } = await httpClient.post<ApiEnvelope<{ message: string }>>(
      '/api/auth/forgot-password',
      { email },
    );
    return data.data;
  },

  async resetPassword(
    token: string,
    newPassword: string,
  ): Promise<{ message: string }> {
    const { data } = await httpClient.post<ApiEnvelope<{ message: string }>>(
      '/api/auth/reset-password',
      { token, newPassword },
    );
    return data.data;
  },

  async me(): Promise<AuthUser> {
    const { data } = await httpClient.get<ApiEnvelope<{ user: AuthUser }>>(
      '/api/auth/me',
    );
    return data.data.user;
  },
};

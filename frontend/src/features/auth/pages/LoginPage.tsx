import { Button } from '@astryxdesign/core';
import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { authApi, extractApiErrorMessage } from '@/features/auth/api/auth.api';
import { loginSchema } from '@/features/auth/dto/auth.dto';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { AlertBanner } from '@/shared/components/ui/AlertBanner';
import { FormField } from '@/shared/components/ui/FormField';
import { mapZodFieldErrors } from '@/shared/utils/zodErrors';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const setSession = useAuthStore((state) => state.setSession);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const from = (location.state as { from?: string } | null)?.from;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});
    setApiError(null);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setFieldErrors(mapZodFieldErrors(parsed.error));
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await authApi.login(parsed.data);
      setSession(result.user, result.accessToken);

      if (result.user.role === 'ADMIN') {
        navigate(from ?? '/admin', { replace: true });
      } else if (!result.user.emailVerified) {
        navigate('/verificar-correo', {
          replace: true,
          state: { email: result.user.email },
        });
      } else {
        navigate(from ?? '/', { replace: true });
      }
    } catch (error) {
      setApiError(extractApiErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-950">
          Iniciar sesión
        </h1>
        <p className="mt-1 text-sm text-zinc-600">
          Ingresa a tu cuenta de Horizon para gestionar tus pedidos.
        </p>
      </div>

      {apiError ? <AlertBanner variant="error" message={apiError} /> : null}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <FormField
          label="Correo electrónico"
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={setEmail}
          error={fieldErrors.email}
          placeholder="tu@correo.com"
        />

        <FormField
          label="Contraseña"
          name="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={setPassword}
          error={fieldErrors.password}
          placeholder="••••••••"
        />

        <div className="flex justify-end">
          <Link
            to="/olvide-contrasena"
            className="text-xs font-medium text-zinc-600 underline-offset-4 transition-colors hover:text-zinc-950 hover:underline"
          >
            ¿Olvidaste tu contraseña?
          </Link>
        </div>

        <Button
          type="submit"
          label="Ingresar"
          variant="primary"
          size="lg"
          width="100%"
          isLoading={isSubmitting}
        />
      </form>

      <p className="text-center text-sm text-zinc-600">
        ¿No tienes cuenta?{' '}
        <Link
          to="/registro"
          className="font-semibold text-zinc-950 hover:underline"
        >
          Crear cuenta
        </Link>
      </p>
    </div>
  );
}

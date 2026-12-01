import { Button } from '@astryxdesign/core';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi, extractApiErrorMessage } from '@/features/auth/api/auth.api';
import { registerSchema } from '@/features/auth/dto/auth.dto';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { AlertBanner } from '@/shared/components/ui/AlertBanner';
import { FormField } from '@/shared/components/ui/FormField';
import { mapZodFieldErrors } from '@/shared/utils/zodErrors';

export function RegisterPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((state) => state.setSession);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});
    setApiError(null);

    const parsed = registerSchema.safeParse({
      fullName,
      email,
      phone,
      password,
    });
    if (!parsed.success) {
      setFieldErrors(mapZodFieldErrors(parsed.error));
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await authApi.register(parsed.data);
      setSession(result.user, result.accessToken);
      navigate('/verificar-correo', {
        replace: true,
        state: { email: result.user.email },
      });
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
          Crear cuenta
        </h1>
        <p className="mt-1 text-sm text-zinc-600">
          Regístrate para hacer seguimiento a tus pedidos, incluso compras previas como invitado.
        </p>
      </div>

      {apiError ? <AlertBanner variant="error" message={apiError} /> : null}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <FormField
          label="Nombre completo"
          name="fullName"
          type="text"
          autoComplete="name"
          value={fullName}
          onChange={setFullName}
          error={fieldErrors.fullName}
          placeholder="Laura Gómez"
        />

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
          label="WhatsApp / Teléfono"
          name="phone"
          type="tel"
          autoComplete="tel"
          isOptional
          value={phone}
          onChange={setPhone}
          error={fieldErrors.phone}
          placeholder="300 123 4567"
        />

        <FormField
          label="Contraseña (mínimo 8 caracteres)"
          name="password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={setPassword}
          error={fieldErrors.password}
          placeholder="••••••••"
        />

        <Button
          type="submit"
          label="Registrarme"
          variant="primary"
          size="lg"
          width="100%"
          isLoading={isSubmitting}
        />
      </form>

      <p className="text-center text-sm text-zinc-600">
        ¿Ya tienes cuenta?{' '}
        <Link
          to="/login"
          className="font-semibold text-zinc-950 hover:underline"
        >
          Inicia sesión
        </Link>
      </p>
    </div>
  );
}

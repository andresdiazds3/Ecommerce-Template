import { Button } from '@astryxdesign/core';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { authApi, extractApiErrorMessage } from '@/features/auth/api/auth.api';
import { forgotPasswordSchema } from '@/features/auth/dto/auth.dto';
import { AlertBanner } from '@/shared/components/ui/AlertBanner';
import { FormField } from '@/shared/components/ui/FormField';
import { mapZodFieldErrors } from '@/shared/utils/zodErrors';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [statusMessage, setStatusMessage] = useState<{
    variant: 'error' | 'success';
    text: string;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});
    setStatusMessage(null);

    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setFieldErrors(mapZodFieldErrors(parsed.error));
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await authApi.forgotPassword(parsed.data.email);
      setStatusMessage({ variant: 'success', text: result.message });
    } catch (error) {
      setStatusMessage({
        variant: 'error',
        text: extractApiErrorMessage(error),
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-950">
          Recuperar contraseña
        </h1>
        <p className="mt-1 text-sm text-zinc-600">
          Te enviaremos un enlace temporal (30 minutos) para definir una nueva contraseña.
        </p>
      </div>

      {statusMessage ? (
        <AlertBanner
          variant={statusMessage.variant}
          message={statusMessage.text}
        />
      ) : null}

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

        <Button
          type="submit"
          label="Enviar enlace de recuperación"
          variant="primary"
          size="lg"
          width="100%"
          isLoading={isSubmitting}
        />
      </form>

      <p className="text-center text-sm text-zinc-600">
        <Link
          to="/login"
          className="font-semibold text-zinc-950 hover:underline"
        >
          Volver a iniciar sesión
        </Link>
      </p>
    </div>
  );
}

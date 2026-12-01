import { Button } from '@astryxdesign/core';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { authApi, extractApiErrorMessage } from '@/features/auth/api/auth.api';
import { resetPasswordSchema } from '@/features/auth/dto/auth.dto';
import { AlertBanner } from '@/shared/components/ui/AlertBanner';
import { FormField } from '@/shared/components/ui/FormField';
import { mapZodFieldErrors } from '@/shared/utils/zodErrors';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') ?? '';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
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

    if (!token) {
      setStatusMessage({
        variant: 'error',
        text: 'El enlace de recuperación no es válido o está incompleto.',
      });
      return;
    }

    const parsed = resetPasswordSchema.safeParse({
      newPassword,
      confirmPassword,
    });
    if (!parsed.success) {
      setFieldErrors(mapZodFieldErrors(parsed.error));
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await authApi.resetPassword(token, parsed.data.newPassword);
      setStatusMessage({ variant: 'success', text: result.message });
      setTimeout(() => navigate('/login', { replace: true }), 1500);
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
          Nueva contraseña
        </h1>
        <p className="mt-1 text-sm text-zinc-600">
          Define una nueva contraseña segura para tu cuenta.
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
          label="Nueva contraseña"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          value={newPassword}
          onChange={setNewPassword}
          error={fieldErrors.newPassword}
          placeholder="••••••••"
        />

        <FormField
          label="Confirmar contraseña"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={setConfirmPassword}
          error={fieldErrors.confirmPassword}
          placeholder="••••••••"
        />

        <Button
          type="submit"
          label="Guardar nueva contraseña"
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
          Ir a iniciar sesión
        </Link>
      </p>
    </div>
  );
}

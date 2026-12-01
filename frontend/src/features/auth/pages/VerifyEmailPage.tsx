import { Button } from '@astryxdesign/core';
import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { authApi, extractApiErrorMessage } from '@/features/auth/api/auth.api';
import { verifyEmailSchema } from '@/features/auth/dto/auth.dto';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { AlertBanner } from '@/shared/components/ui/AlertBanner';
import { FormField } from '@/shared/components/ui/FormField';
import { mapZodFieldErrors } from '@/shared/utils/zodErrors';

export function VerifyEmailPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const currentUser = useAuthStore((state) => state.user);
  const setSession = useAuthStore((state) => state.setSession);

  const initialEmail =
    (location.state as { email?: string } | null)?.email ??
    currentUser?.email ??
    '';

  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [statusMessage, setStatusMessage] = useState<{
    variant: 'error' | 'success';
    text: string;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});
    setStatusMessage(null);

    const parsed = verifyEmailSchema.safeParse({ email, otp });
    if (!parsed.success) {
      setFieldErrors(mapZodFieldErrors(parsed.error));
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await authApi.verifyEmail(parsed.data);
      setSession(result.user, result.accessToken);
      navigate('/', { replace: true });
    } catch (error) {
      setStatusMessage({
        variant: 'error',
        text: extractApiErrorMessage(error),
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResendCode() {
    setStatusMessage(null);
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail) {
      setFieldErrors({ email: 'Ingresa tu correo para reenviar el código' });
      return;
    }

    setIsResending(true);
    try {
      const result = await authApi.resendCode(trimmedEmail);
      setStatusMessage({ variant: 'success', text: result.message });
    } catch (error) {
      setStatusMessage({
        variant: 'error',
        text: extractApiErrorMessage(error),
      });
    } finally {
      setIsResending(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-950">
          Verifica tu correo
        </h1>
        <p className="mt-1 text-sm text-zinc-600">
          Ingresa el código de 6 dígitos enviado a tu correo (válido por 15 minutos).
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
          value={email}
          onChange={setEmail}
          error={fieldErrors.email}
          placeholder="tu@correo.com"
        />

        <FormField
          label="Código de verificación (OTP)"
          name="otp"
          type="text"
          inputMode="numeric"
          value={otp}
          onChange={(val) => setOtp(val.replace(/\D/g, '').slice(0, 6))}
          error={fieldErrors.otp}
          placeholder="123456"
        />

        <Button
          type="submit"
          label="Verificar correo"
          variant="primary"
          size="lg"
          width="100%"
          isLoading={isSubmitting}
        />
      </form>

      <div className="flex justify-center">
        <Button
          type="button"
          label="¿No recibiste el código? Reenviar"
          variant="ghost"
          size="sm"
          isLoading={isResending}
          onClick={handleResendCode}
        />
      </div>
    </div>
  );
}

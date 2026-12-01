import type { ZodError } from 'zod';

/** Convierte un ZodError en un mapa plano `{ campo: mensaje }` para formularios. */
export function mapZodFieldErrors(error: ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field === 'string' && !fieldErrors[field]) {
      fieldErrors[field] = issue.message;
    }
  }
  return fieldErrors;
}

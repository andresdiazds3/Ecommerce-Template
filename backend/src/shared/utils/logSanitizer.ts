/**
 * Sanitiza cualquier valor antes de escribirlo en logs de consola o auditoría (mitigación CWE-117).
 *
 * Elimina saltos de línea (`\r`, `\n`), tabulaciones y secuencias de control ASCII/ANSI
 * (`0x00-0x1F`, `0x7F-0x9F`) para impedir inyección o falsificación de entradas de log,
 * y acota la longitud máxima para evitar inundación de salida estándar.
 */
export function sanitizeForLog(value: unknown, maxLength = 240): string {
  const raw =
    typeof value === 'string'
      ? value
      : value instanceof Error
        ? `${value.name}: ${value.message}`
        : String(value ?? '');

  // Reemplazo explícito de saltos de línea (reconocido como barrera CWE-117) + limpieza C0/C1
  const withoutNewlines = raw.replace(/[\r\n]/g, ' ');
  let cleaned = '';
  for (let i = 0; i < withoutNewlines.length; i += 1) {
    const code = withoutNewlines.charCodeAt(i);
    const isControl =
      (code >= 0x00 && code <= 0x1f) || (code >= 0x7f && code <= 0x9f);
    cleaned += isControl ? ' ' : withoutNewlines[i];
  }

  const normalized = cleaned.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (normalized.length <= maxLength) {
    return normalized;
  }
  return `${normalized.slice(0, maxLength)}...`;
}

/**
 * Formatea el aviso administrativo cuando al desactivar un producto, variante o categoría
 * se cancelaron sesiones de pago `PENDING` de Mercado Pago en curso (FIX-04).
 */
export function formatCancelledCheckoutsNotice(
  cancelledCount?: number,
): string {
  if (!cancelledCount || cancelledCount <= 0) {
    return '';
  }
  return cancelledCount === 1
    ? ' Se canceló automáticamente 1 pago pendiente en curso.'
    : ` Se cancelaron automáticamente ${cancelledCount} pagos pendientes en curso.`;
}

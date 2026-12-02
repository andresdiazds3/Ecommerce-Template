import { storeConfig } from '@/config/store.config';

const copFormatter = new Intl.NumberFormat(storeConfig.locale, {
  style: 'currency',
  currency: storeConfig.currency,
  maximumFractionDigits: 0,
});

/** Formatea montos enteros en pesos colombianos (COP). */
export function formatCOP(amount: number): string {
  return copFormatter.format(amount);
}

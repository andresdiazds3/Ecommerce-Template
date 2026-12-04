import type { ShippingMode } from '../../generated/prisma/client.js';

export interface ShippingRuleInput {
  originCity: string;
  shippingMode: ShippingMode;
  flatShippingCop: number;
  localCityShippingCop: number;
  nationalShippingCop: number;
  freeShippingThresholdCop: number;
}

export interface ShippingCalculationResult {
  shippingCost: number;
  freeShippingThreshold: number;
  freeShippingRemaining: number;
  appliedZone: 'FREE_ALL' | 'FREE_THRESHOLD' | 'LOCAL' | 'NATIONAL' | 'FLAT';
}

/**
 * Normaliza nombres de ciudad eliminando tildes, signos y mayúsculas para comparar
 * correctamente `"Medellín, Antioquia"` o `"medellin"` contra `originCity = "Medellín"`.
 */
export function normalizeCityForMatch(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Determina si la ciudad de destino ingresada corresponde a la ciudad sede del comercio. */
export function isLocalCityMatch(
  destinationCity: string | undefined | null,
  originCity: string,
): boolean {
  if (!destinationCity) return false;
  const normalizedOrigin = normalizeCityForMatch(originCity);
  const normalizedDest = normalizeCityForMatch(destinationCity);
  if (!normalizedOrigin || !normalizedDest) return false;

  // Coincidencia exacta o ciudad sede al inicio (ej. "medellin antioquia" empieza por "medellin")
  return (
    normalizedDest === normalizedOrigin ||
    normalizedDest.startsWith(`${normalizedOrigin} `)
  );
}

/**
 * Fuente única de verdad para el cálculo del envío en COP enteros (100% en backend).
 * Soporta envío gratis total, umbral de envío gratis, tarifa única nacional o
 * tarifa diferenciada (ciudad local vs resto del país).
 */
export function calculateServerShipping(
  subtotalFinalCop: number,
  rules: ShippingRuleInput,
  destinationCity?: string | null,
): ShippingCalculationResult {
  const safeSubtotal = Math.max(0, Math.round(subtotalFinalCop));
  const threshold = Math.max(0, Math.round(rules.freeShippingThresholdCop));

  if (rules.shippingMode === 'FREE_ALL') {
    return {
      shippingCost: 0,
      freeShippingThreshold: 0,
      freeShippingRemaining: 0,
      appliedZone: 'FREE_ALL',
    };
  }

  if (threshold > 0 && safeSubtotal >= threshold) {
    return {
      shippingCost: 0,
      freeShippingThreshold: threshold,
      freeShippingRemaining: 0,
      appliedZone: 'FREE_THRESHOLD',
    };
  }

  const freeShippingRemaining =
    threshold > 0 ? Math.max(0, threshold - safeSubtotal) : 0;

  if (rules.shippingMode === 'LOCAL_AND_NATIONAL') {
    const isLocal = isLocalCityMatch(destinationCity, rules.originCity);
    return {
      shippingCost: isLocal
        ? Math.max(0, Math.round(rules.localCityShippingCop))
        : Math.max(0, Math.round(rules.nationalShippingCop)),
      freeShippingThreshold: threshold,
      freeShippingRemaining,
      appliedZone: isLocal ? 'LOCAL' : 'NATIONAL',
    };
  }

  return {
    shippingCost: Math.max(0, Math.round(rules.flatShippingCop)),
    freeShippingThreshold: threshold,
    freeShippingRemaining,
    appliedZone: 'FLAT',
  };
}

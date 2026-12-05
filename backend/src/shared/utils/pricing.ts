export interface PricingInput {
  basePrice: number;
  discountPercent?: number | null;
  salePrice?: number | null;
  isOnSale: boolean;
}

export interface EffectivePriceResult {
  basePrice: number;
  effectivePrice: number;
  discountAmount: number;
  discountPercent: number;
  hasActiveDiscount: boolean;
}

/**
 * Calcula el precio efectivo final de un producto en COP (entero sin decimales).
 * Fuente única de verdad para catálogo, carrito y checkout server-side (HU-08 / RF-04).
 *
 * Prioridad cuando `isOnSale === true`:
 * 1. Precio promocional directo (`salePrice`) si es > 0 y estrictamente menor a `basePrice`.
 * 2. Porcentaje de descuento (`discountPercent`) entre 1% y 99%.
 */
export function calculateEffectivePrice(
  input: PricingInput,
): EffectivePriceResult {
  const basePrice = Math.max(0, Math.round(input.basePrice));

  if (!input.isOnSale || basePrice <= 0) {
    return {
      basePrice,
      effectivePrice: basePrice,
      discountAmount: 0,
      discountPercent: 0,
      hasActiveDiscount: false,
    };
  }

  if (
    typeof input.salePrice === 'number' &&
    Number.isFinite(input.salePrice) &&
    input.salePrice > 0 &&
    input.salePrice < basePrice
  ) {
    const effectivePrice = Math.round(input.salePrice);
    const discountAmount = basePrice - effectivePrice;
    const rawPercent = Math.round((discountAmount / basePrice) * 100);
    const discountPercent = Math.min(99, Math.max(1, rawPercent));

    return {
      basePrice,
      effectivePrice,
      discountAmount,
      discountPercent,
      hasActiveDiscount: true,
    };
  }

  if (
    typeof input.discountPercent === 'number' &&
    Number.isInteger(input.discountPercent) &&
    input.discountPercent >= 1 &&
    input.discountPercent <= 99
  ) {
    const effectivePrice = Math.max(
      1,
      Math.round((basePrice * (100 - input.discountPercent)) / 100),
    );
    const discountAmount = Math.max(0, basePrice - effectivePrice);

    if (discountAmount > 0) {
      return {
        basePrice,
        effectivePrice,
        discountAmount,
        discountPercent: input.discountPercent,
        hasActiveDiscount: true,
      };
    }
  }

  return {
    basePrice,
    effectivePrice: basePrice,
    discountAmount: 0,
    discountPercent: 0,
    hasActiveDiscount: false,
  };
}

/**
 * Calcula el precio efectivo para una variante específica en COP.
 * - Si la variante define `priceOverride` (ej. café 500g vs 1kg), se usa como precio base;
 *   si es `null` (ej. ropa en tallas S/M/L), hereda `product.basePrice`.
 * - Si `applyDiscount === false` (FIX-02: oferta selectiva), no se aplica la oferta del producto
 *   a esta variante y se cobra su precio base/propio.
 */
export function calculateVariantEffectivePrice(
  product: PricingInput,
  variantPriceOverride?: number | null,
  applyDiscount = true,
): EffectivePriceResult {
  const effectiveBase =
    typeof variantPriceOverride === 'number' &&
    Number.isInteger(variantPriceOverride) &&
    variantPriceOverride > 0
      ? variantPriceOverride
      : product.basePrice;

  return calculateEffectivePrice({
    ...product,
    basePrice: effectiveBase,
    isOnSale: product.isOnSale && applyDiscount,
  });
}

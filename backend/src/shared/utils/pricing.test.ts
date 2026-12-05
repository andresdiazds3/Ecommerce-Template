import { describe, expect, it } from 'vitest';
import {
  calculateEffectivePrice,
  calculateVariantEffectivePrice,
} from './pricing.js';

describe('calculateEffectivePrice (HU-08)', () => {
  it('devuelve basePrice sin descuento cuando isOnSale es false', () => {
    const result = calculateEffectivePrice({
      basePrice: 85000,
      discountPercent: 20,
      salePrice: 68000,
      isOnSale: false,
    });

    expect(result).toEqual({
      basePrice: 85000,
      effectivePrice: 85000,
      discountAmount: 0,
      discountPercent: 0,
      hasActiveDiscount: false,
    });
  });

  it('calcula precio efectivo entero en COP usando porcentaje (1-99%)', () => {
    const result = calculateEffectivePrice({
      basePrice: 85000,
      discountPercent: 15,
      salePrice: null,
      isOnSale: true,
    });

    expect(result).toEqual({
      basePrice: 85000,
      effectivePrice: 72250,
      discountAmount: 12750,
      discountPercent: 15,
      hasActiveDiscount: true,
    });
  });

  it('aplica precio promocional directo cuando es válido y menor a basePrice', () => {
    const result = calculateEffectivePrice({
      basePrice: 100000,
      discountPercent: null,
      salePrice: 75000,
      isOnSale: true,
    });

    expect(result).toEqual({
      basePrice: 100000,
      effectivePrice: 75000,
      discountAmount: 25000,
      discountPercent: 25,
      hasActiveDiscount: true,
    });
  });

  it('prioriza salePrice válido cuando ambos campos existen en base de datos', () => {
    const result = calculateEffectivePrice({
      basePrice: 85000,
      discountPercent: 10,
      salePrice: 70000,
      isOnSale: true,
    });

    expect(result.effectivePrice).toBe(70000);
    expect(result.discountAmount).toBe(15000);
    expect(result.discountPercent).toBe(18);
    expect(result.hasActiveDiscount).toBe(true);
  });

  it('ignora configuraciones inválidas (salePrice >= basePrice, porcentaje fuera de 1-99 o sin oferta)', () => {
    expect(
      calculateEffectivePrice({
        basePrice: 50000,
        salePrice: 50000,
        discountPercent: null,
        isOnSale: true,
      }).hasActiveDiscount,
    ).toBe(false);

    expect(
      calculateEffectivePrice({
        basePrice: 50000,
        salePrice: 60000,
        discountPercent: null,
        isOnSale: true,
      }).effectivePrice,
    ).toBe(50000);

    expect(
      calculateEffectivePrice({
        basePrice: 50000,
        salePrice: null,
        discountPercent: 100,
        isOnSale: true,
      }).hasActiveDiscount,
    ).toBe(false);

    expect(
      calculateEffectivePrice({
        basePrice: 50000,
        salePrice: null,
        discountPercent: null,
        isOnSale: true,
      }).hasActiveDiscount,
    ).toBe(false);
  });

  it('calcula precio efectivo usando priceOverride de variante o heredando basePrice', () => {
    const coffeeProduct = {
      basePrice: 28000,
      discountPercent: 10,
      salePrice: null,
      isOnSale: true,
    };

    // Sin priceOverride: hereda basePrice del producto (ropa)
    expect(calculateVariantEffectivePrice(coffeeProduct, null)).toEqual({
      basePrice: 28000,
      effectivePrice: 25200,
      discountAmount: 2800,
      discountPercent: 10,
      hasActiveDiscount: true,
    });

    // Con priceOverride (ej. bolsa 500g = $50.000): aplica el 10% sobre $50.000
    expect(calculateVariantEffectivePrice(coffeeProduct, 50000)).toEqual({
      basePrice: 50000,
      effectivePrice: 45000,
      discountAmount: 5000,
      discountPercent: 10,
      hasActiveDiscount: true,
    });

    // FIX-02: Con applyDiscount=false, ignora la oferta del producto y cobra el precio base/propio
    expect(calculateVariantEffectivePrice(coffeeProduct, 50000, false)).toEqual({
      basePrice: 50000,
      effectivePrice: 50000,
      discountAmount: 0,
      discountPercent: 0,
      hasActiveDiscount: false,
    });
  });
});

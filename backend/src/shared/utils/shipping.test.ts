import { describe, expect, it } from 'vitest';
import {
  calculateServerShipping,
  isLocalCityMatch,
} from './shipping.js';

describe('shipping utils — Cálculo server-side por zonas y umbral en COP', () => {
  it('reconoce la ciudad local ignorando tildes, mayúsculas y departamento', () => {
    expect(isLocalCityMatch('Medellín', 'Medellín')).toBe(true);
    expect(isLocalCityMatch('medellin, antioquia', 'Medellín')).toBe(true);
    expect(isLocalCityMatch('Bogotá D.C.', 'Medellín')).toBe(false);
  });

  it('aplica tarifa local vs nacional en modo LOCAL_AND_NATIONAL y envío gratis al superar el umbral', () => {
    const rules = {
      originCity: 'Medellín',
      shippingMode: 'LOCAL_AND_NATIONAL' as const,
      flatShippingCop: 15000,
      localCityShippingCop: 8000,
      nationalShippingCop: 18000,
      freeShippingThresholdCop: 200000,
    };

    const local = calculateServerShipping(90000, rules, 'Medellin, Antioquia');
    expect(local).toEqual({
      shippingCost: 8000,
      freeShippingThreshold: 200000,
      freeShippingRemaining: 110000,
      appliedZone: 'LOCAL',
    });

    const national = calculateServerShipping(90000, rules, 'Cali');
    expect(national).toEqual({
      shippingCost: 18000,
      freeShippingThreshold: 200000,
      freeShippingRemaining: 110000,
      appliedZone: 'NATIONAL',
    });

    const freeThreshold = calculateServerShipping(200000, rules, 'Cali');
    expect(freeThreshold).toEqual({
      shippingCost: 0,
      freeShippingThreshold: 200000,
      freeShippingRemaining: 0,
      appliedZone: 'FREE_THRESHOLD',
    });
  });

  it('aplica $0 COP en modo FREE_ALL y desactiva umbral cuando freeShippingThresholdCop es 0', () => {
    const freeAll = calculateServerShipping(
      50000,
      {
        originCity: 'Bogotá',
        shippingMode: 'FREE_ALL',
        flatShippingCop: 15000,
        localCityShippingCop: 8000,
        nationalShippingCop: 15000,
        freeShippingThresholdCop: 200000,
      },
      'Barranquilla',
    );
    expect(freeAll.shippingCost).toBe(0);
    expect(freeAll.appliedZone).toBe('FREE_ALL');

    const noThreshold = calculateServerShipping(
      500000,
      {
        originCity: 'Bogotá',
        shippingMode: 'FLAT_NATIONAL',
        flatShippingCop: 12000,
        localCityShippingCop: 8000,
        nationalShippingCop: 12000,
        freeShippingThresholdCop: 0,
      },
      'Barranquilla',
    );
    expect(noThreshold.shippingCost).toBe(12000);
    expect(noThreshold.freeShippingRemaining).toBe(0);
    expect(noThreshold.appliedZone).toBe('FLAT');
  });
});

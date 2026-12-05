import { describe, expect, it } from 'vitest';
import { buildAdminWhatsAppUrl } from './whatsapp.js';

describe('buildAdminWhatsAppUrl — Enlace WhatsApp 1-clic (HU-21)', () => {
  it('interpola la plantilla personalizada del comercio con {cliente}, {pedido} y {total}', () => {
    const url = buildAdminWhatsAppUrl({
      whatsappPhone: '+57 300 123-4567',
      customerName: 'Laura Gómez Pérez',
      orderNumber: 'HZ-20261204-AA11BB22',
      totalCop: 125000,
      storeName: 'Horizon',
      status: 'PENDING_TRANSFER',
      paymentMethod: 'BANK_TRANSFER',
      customTemplate:
        'Hola {cliente}, recibimos tu pedido {pedido} por {total}. Cuenta Bancolombia 123.',
    });

    expect(url.startsWith('https://wa.me/573001234567?text=')).toBe(true);
    const decoded = decodeURIComponent(url.split('?text=')[1] ?? '');
    expect(decoded).toContain('Hola Laura');
    expect(decoded).toContain('HZ-20261204-AA11BB22');
    expect(decoded).toContain('125.000');
    expect(decoded).toContain('Bancolombia 123');
  });

  it('genera mensajes contextuales automáticos cuando no hay plantilla personalizada', () => {
    const transferUrl = buildAdminWhatsAppUrl({
      whatsappPhone: '573009998877',
      customerName: 'Carlos Ruiz',
      orderNumber: 'HZ-20261204-BT000001',
      totalCop: 85000,
      storeName: 'Horizon Commerce',
      status: 'PENDING_TRANSFER',
      paymentMethod: 'BANK_TRANSFER',
    });
    expect(decodeURIComponent(transferUrl)).toContain('transferencia');

    const codUrl = buildAdminWhatsAppUrl({
      whatsappPhone: '573009998877',
      customerName: 'Ana Pérez',
      orderNumber: 'HZ-20261204-COD00001',
      totalCop: 95000,
      storeName: 'Horizon Commerce',
      status: 'PENDING',
      paymentMethod: 'CASH_ON_DELIVERY',
    });
    expect(decodeURIComponent(codUrl)).toContain('contraentrega');

    const oosUrl = buildAdminWhatsAppUrl({
      whatsappPhone: '573009998877',
      customerName: 'Sofía Mejía',
      orderNumber: 'HZ-20261204-OOS00001',
      totalCop: 95000,
      storeName: 'Horizon Commerce',
      status: 'PAID_OUT_OF_STOCK',
      paymentMethod: 'MERCADO_PAGO',
    });
    expect(decodeURIComponent(oosUrl)).toContain('disponibilidad');
  });
});

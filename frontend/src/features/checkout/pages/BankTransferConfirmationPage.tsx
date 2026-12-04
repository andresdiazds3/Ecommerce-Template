import { Badge, Button, Card, Divider } from '@astryxdesign/core';
import {
  ArrowRight,
  Building2,
  Check,
  Copy,
  MessageCircle,
  ShieldCheck,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuthStore } from '@/features/auth/store/auth.store';
import type { CreateBankTransferCheckoutResponse } from '@/features/checkout/dto/checkout.dto';
import { formatCOP } from '@/shared/utils/currency';

interface BankTransferLocationState {
  transferOrder?: CreateBankTransferCheckoutResponse;
}

function readStoredBankTransfer(
  orderNumber: string | null,
): CreateBankTransferCheckoutResponse | null {
  if (!orderNumber) return null;
  try {
    const raw = sessionStorage.getItem(`horizon_bank_transfer_${orderNumber}`);
    if (!raw) return null;
    return JSON.parse(raw) as CreateBankTransferCheckoutResponse;
  } catch {
    return null;
  }
}

/**
 * Pantalla de confirmación para Checkout por Transferencia Bancaria (`HU-19` / `RF-14`).
 *
 * Las unidades ya fueron reservadas atómicamente en estado `PENDING_TRANSFER` y el número
 * de WhatsApp del comprador quedó registrado para que el comercio lo contacte en 1 clic
 * desde el panel administrativo (`HU-20` / `HU-21`).
 */
export function BankTransferConfirmationPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const user = useAuthStore((state) => state.user);
  const [copiedOrder, setCopiedOrder] = useState(false);

  const queryOrderNumber = searchParams.get('orderNumber');
  const locationState = (location.state ??
    null) as BankTransferLocationState | null;

  const transferOrder = useMemo(
    () =>
      locationState?.transferOrder ?? readStoredBankTransfer(queryOrderNumber),
    [locationState, queryOrderNumber],
  );

  async function handleCopyOrderNumber(orderNumber: string) {
    try {
      await navigator.clipboard.writeText(orderNumber);
      setCopiedOrder(true);
      setTimeout(() => setCopiedOrder(false), 2000);
    } catch {
      // Clipboard API no disponible en contextos sin permisos
    }
  }

  if (!transferOrder) {
    return (
      <div className="mx-auto max-w-lg py-12">
        <Card elevation="low" padding={6} width="100%">
          <div className="space-y-4 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-zinc-100 text-zinc-700">
              <Building2 className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-semibold text-zinc-950">
              Pedido por transferencia
            </h1>
            <p className="text-sm text-zinc-600">
              Si ya registraste tu pedido por transferencia, puedes consultarlo
              en <strong>Mis Pedidos</strong> o continuar explorando el
              catálogo.
            </p>
            <div className="flex flex-col gap-2.5 pt-2 sm:flex-row sm:justify-center">
              <Button
                label="Ver mis pedidos"
                variant="primary"
                size="md"
                icon={<ArrowRight className="h-4 w-4" />}
                onClick={() => navigate('/mis-pedidos')}
              />
              <Button
                label="Ir al catálogo"
                variant="secondary"
                size="md"
                onClick={() => navigate('/catalogo')}
              />
            </div>
          </div>
        </Card>
      </div>
    );
  }

  const { orderNumber, summary, whatsappPhone, customerName, paymentMethod } =
    transferOrder;
  const isCashOnDelivery = paymentMethod === 'CASH_ON_DELIVERY';

  return (
    <div className="mx-auto max-w-xl py-8 sm:py-12">
      <Card elevation="low" padding={6} width="100%">
        <div className="space-y-6">
          {/* Cabecera animada */}
          <div className="space-y-3 text-center">
            <div className="flex justify-center">
              <div className="relative flex h-20 w-20 items-center justify-center">
                <span
                  aria-hidden="true"
                  className="hz-animate-ring-expand absolute inset-0 rounded-full border-2 border-emerald-500/50"
                />
                <div className="hz-animate-pop-in relative flex h-20 w-20 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
                  <svg
                    viewBox="0 0 36 36"
                    className="h-10 w-10"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M9.5 18.5L15.5 24.5L27 12.5"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="hz-animate-check-draw"
                    />
                  </svg>
                </div>
              </div>
            </div>

            <div className="flex justify-center">
              <Badge
                label={
                  isCashOnDelivery
                    ? 'Pago contraentrega'
                    : 'Pendiente de transferencia'
                }
                variant={isCashOnDelivery ? 'info' : 'warning'}
              />
            </div>

            <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 sm:text-3xl">
              ¡Gracias, {customerName.split(' ')[0]}! Tu pedido quedó reservado
            </h1>

            <p className="mx-auto max-w-md text-sm leading-relaxed text-zinc-600">
              {isCashOnDelivery
                ? 'Tus unidades ya fueron apartadas del inventario. Nuestro equipo confirmará tu despacho por WhatsApp y pagarás al recibir el pedido.'
                : 'Tus unidades ya fueron apartadas del inventario. Muy pronto nuestro equipo te escribirá a tu WhatsApp con los datos de pago para completar la transferencia.'}
            </p>
          </div>

          {/* Resumen de referencia y WhatsApp registrado */}
          <div className="space-y-3 rounded-xl border border-zinc-200 bg-[#fafaf9] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                  Número de pedido
                </p>
                <p className="font-mono text-base font-bold text-zinc-950">
                  {orderNumber}
                </p>
              </div>
              <Button
                label={copiedOrder ? 'Copiado' : 'Copiar'}
                variant="secondary"
                size="sm"
                icon={
                  copiedOrder ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )
                }
                onClick={() => void handleCopyOrderNumber(orderNumber)}
              />
            </div>

            <Divider />

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-zinc-500">WhatsApp de contacto</span>
                <span className="font-mono font-semibold text-zinc-950">
                  +{whatsappPhone}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-zinc-500">Total a transferir</span>
                <span className="text-xl font-bold text-zinc-950">
                  {formatCOP(summary.total)}
                </span>
              </div>
            </div>
          </div>

          {/* Qué sigue */}
          <div className="grid gap-3 text-left sm:grid-cols-2">
            <div className="flex items-start gap-2.5 rounded-lg bg-[#f5f5f3] p-3.5 text-xs text-zinc-700">
              <MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <div>
                <p className="font-semibold text-zinc-950">
                  Contacto por WhatsApp
                </p>
                <p className="mt-0.5 leading-relaxed text-zinc-500">
                  Te escribiremos al +{whatsappPhone} con los datos bancarios y
                  el resumen de tu compra.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 rounded-lg bg-[#f5f5f3] p-3.5 text-xs text-zinc-700">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-zinc-900" />
              <div>
                <p className="font-semibold text-zinc-950">
                  Aprobación y confirmación
                </p>
                <p className="mt-0.5 leading-relaxed text-zinc-500">
                  Al validar tu comprobante, aprobamos el pedido y te enviamos
                  la confirmación oficial por correo.
                </p>
              </div>
            </div>
          </div>

          <Divider />

          <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Button
              label="Ver mis pedidos"
              variant="primary"
              size="lg"
              icon={<ArrowRight className="h-4 w-4" />}
              onClick={() => navigate('/mis-pedidos')}
            />
            <Button
              label="Seguir comprando"
              variant="secondary"
              size="lg"
              onClick={() => navigate('/catalogo')}
            />
          </div>

          {!user ? (
            <p className="text-center text-xs text-zinc-500">
              ¿Compraste como invitado?{' '}
              <Link
                to="/registro"
                className="font-semibold text-zinc-950 underline-offset-4 hover:underline"
              >
                Crea tu cuenta aquí
              </Link>{' '}
              con el mismo correo para hacer seguimiento a este pedido.
            </p>
          ) : null}
        </div>
      </Card>
    </div>
  );
}

import { Badge, Button, Card, Divider } from '@astryxdesign/core';
import {
  ArrowRight,
  Clock,
  Mail,
  PackageCheck,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  XCircle,
} from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { useCartStore } from '@/features/cart/store/cart.store';

export type CheckoutOutcome = 'success' | 'pending' | 'failure';

interface CheckoutResultPageProps {
  /** Permite forzar el estado desde rutas amigables (`/checkout/exito`, `/checkout/pendiente`, `/checkout/error`). */
  forcedStatus?: CheckoutOutcome;
}

/**
 * Normaliza los parámetros de retorno de Mercado Pago (`status`, `collection_status`)
 * a los tres estados visuales soportados en `HU-18`.
 */
function resolveCheckoutOutcome(
  forcedStatus: CheckoutOutcome | undefined,
  rawStatus: string | null,
  collectionStatus: string | null,
): CheckoutOutcome {
  if (forcedStatus) return forcedStatus;

  const candidate = (rawStatus ?? collectionStatus ?? 'pending')
    .trim()
    .toLowerCase();

  if (
    candidate === 'success' ||
    candidate === 'approved' ||
    candidate === 'processed'
  ) {
    return 'success';
  }

  if (
    candidate === 'failure' ||
    candidate === 'rejected' ||
    candidate === 'cancelled' ||
    candidate === 'canceled' ||
    candidate === 'expired' ||
    candidate === 'failed'
  ) {
    return 'failure';
  }

  return 'pending';
}

/**
 * Pantallas definitivas de resultado post-checkout (`HU-18`).
 *
 * Regla crítica de seguridad (RF-12 / AGENTS.md):
 * Esta vista es **100% de solo lectura** respecto a la base de datos: jamás realiza peticiones
 * para marcar un pedido como pagado. El estado real en PostgreSQL solo cambia mediante el
 * webhook firmado HMAC-SHA256 de Mercado Pago (`HU-16`).
 *
 * Comportamiento del carrito local:
 * - `success` / `pending`: limpia el carrito persistente una sola vez para evitar re-compras accidentales.
 * - `failure`: conserva el carrito intacto para que el comprador reintente en 1 clic.
 */
export function CheckoutResultPage({ forcedStatus }: CheckoutResultPageProps) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const user = useAuthStore((state) => state.user);
  const clearCart = useCartStore((state) => state.clearCart);
  const hasClearedCartRef = useRef(false);

  const outcome = resolveCheckoutOutcome(
    forcedStatus,
    searchParams.get('status'),
    searchParams.get('collection_status'),
  );
  const orderNumber = searchParams.get('orderNumber');
  const externalRefId =
    searchParams.get('order_id') ??
    searchParams.get('payment_id') ??
    searchParams.get('collection_id');

  useEffect(() => {
    if (hasClearedCartRef.current) return;
    if (outcome === 'success' || outcome === 'pending') {
      hasClearedCartRef.current = true;
      clearCart();
    }
  }, [outcome, clearCart]);

  return (
    <div className="mx-auto max-w-xl py-8 sm:py-14">
      <Card elevation="low" padding={6} width="100%">
        <div className="space-y-6 text-center">
          {/* Icono principal animado según resultado */}
          <div className="flex justify-center pt-2">
            {outcome === 'success' ? (
              <div className="relative flex h-20 w-20 items-center justify-center">
                <span
                  aria-hidden="true"
                  className="hz-animate-ring-expand absolute inset-0 rounded-full border-2 border-emerald-500/60"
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
            ) : outcome === 'pending' ? (
              <div className="hz-animate-pop-in flex h-20 w-20 items-center justify-center rounded-full bg-amber-50 text-amber-600 ring-1 ring-amber-200">
                <Clock className="h-9 w-9" />
              </div>
            ) : (
              <div className="hz-animate-pop-in flex h-20 w-20 items-center justify-center rounded-full bg-red-50 text-red-600 ring-1 ring-red-200">
                <XCircle className="h-9 w-9" />
              </div>
            )}
          </div>

          {/* Estado y mensaje principal */}
          <div className="space-y-2">
            <div className="flex justify-center">
              {outcome === 'success' ? (
                <Badge label="Pago exitoso" variant="success" />
              ) : outcome === 'pending' ? (
                <Badge label="Pago en validación" variant="warning" />
              ) : (
                <Badge label="Pago no completado" variant="error" />
              )}
            </div>

            <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 sm:text-3xl">
              {outcome === 'success'
                ? '¡Gracias por tu compra!'
                : outcome === 'pending'
                  ? 'Tu pago está siendo verificado'
                  : 'No pudimos completar tu pago'}
            </h1>

            <p className="mx-auto max-w-md text-sm leading-relaxed text-zinc-600">
              {outcome === 'success'
                ? 'Hemos recibido el retorno de tu pago. En cuanto Mercado Pago confirme la transacción en nuestro servidor, te enviaremos el correo de confirmación.'
                : outcome === 'pending'
                  ? 'Si pagaste por PSE o en efectivo, la entidad bancaria puede tardar unos minutos en confirmar la operación. Te avisaremos por correo apenas quede acreditada.'
                  : 'La transacción fue rechazada, cancelada o el enlace de 10 minutos expiró. No te preocupes: tu carrito sigue intacto para que puedas intentarlo de nuevo.'}
            </p>
          </div>

          {/* Referencia del pedido */}
          {orderNumber || externalRefId ? (
            <div className="mx-auto max-w-sm rounded-xl border border-zinc-200 bg-[#fafaf9] px-4 py-3 text-xs">
              {orderNumber ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-zinc-500">Número de pedido</span>
                  <span className="font-mono font-semibold text-zinc-950">
                    {orderNumber}
                  </span>
                </div>
              ) : null}
              {externalRefId ? (
                <div className="mt-1.5 flex items-center justify-between gap-2 border-t border-zinc-200/70 pt-1.5">
                  <span className="text-zinc-500">Referencia pasarela</span>
                  <span className="truncate font-mono text-[11px] text-zinc-700">
                    {externalRefId}
                  </span>
                </div>
              ) : null}
            </div>
          ) : null}

          <Divider />

          {/* Pasos siguientes según resultado */}
          {outcome === 'success' ? (
            <div className="grid gap-3 text-left sm:grid-cols-2">
              <div className="flex items-start gap-2.5 rounded-lg bg-[#f5f5f3] p-3.5 text-xs text-zinc-700">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-zinc-900" />
                <div>
                  <p className="font-semibold text-zinc-950">
                    Confirmación por correo
                  </p>
                  <p className="mt-0.5 leading-relaxed text-zinc-500">
                    Recibirás el resumen oficial en el correo registrado en tu
                    compra.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 rounded-lg bg-[#f5f5f3] p-3.5 text-xs text-zinc-700">
                <PackageCheck className="mt-0.5 h-4 w-4 shrink-0 text-zinc-900" />
                <div>
                  <p className="font-semibold text-zinc-950">
                    Seguimiento del pedido
                  </p>
                  <p className="mt-0.5 leading-relaxed text-zinc-500">
                    {user
                      ? 'Consulta el avance de alistamiento y envío desde Mis Pedidos.'
                      : 'Si creas y verificas tu cuenta con este mismo correo, tu compra se vinculará automáticamente.'}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-2.5 rounded-lg bg-[#f5f5f3] p-3.5 text-left text-xs text-zinc-600">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-zinc-900" />
              <p className="leading-relaxed">
                Por tu seguridad, el estado oficial del pedido únicamente se
                actualiza mediante notificación criptográfica verificada de
                Mercado Pago en nuestro servidor.
              </p>
            </div>
          )}

          {/* Botones de acción */}
          <div className="flex flex-col gap-2.5 pt-1 sm:flex-row sm:justify-center">
            {outcome === 'failure' ? (
              <>
                <Button
                  label="Reintentar pago"
                  variant="primary"
                  size="lg"
                  icon={<RefreshCw className="h-4 w-4" />}
                  onClick={() => navigate('/checkout')}
                />
                <Button
                  label="Revisar mi carrito"
                  variant="secondary"
                  size="lg"
                  icon={<ShoppingBag className="h-4 w-4" />}
                  onClick={() => navigate('/carrito')}
                />
              </>
            ) : (
              <>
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
              </>
            )}
          </div>

          {!user && outcome !== 'failure' ? (
            <p className="text-xs text-zinc-500">
              ¿Compraste como invitado?{' '}
              <Link
                to="/registro"
                className="font-semibold text-zinc-950 underline-offset-4 hover:underline"
              >
                Crea tu cuenta aquí
              </Link>{' '}
              con el mismo correo para ver el historial de este pedido.
            </p>
          ) : null}
        </div>
      </Card>
    </div>
  );
}

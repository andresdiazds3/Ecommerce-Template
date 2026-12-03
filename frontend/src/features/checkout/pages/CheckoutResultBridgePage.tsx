import { Badge, Button, Card } from '@astryxdesign/core';
import { ArrowRight, Clock, Info } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';

/**
 * Vista puente de retorno post-pasarela (`/checkout/resultado`).
 *
 * Garantiza que `success_url`, `pending_url` y `failure_url` de Mercado Pago Orders API
 * tengan una ruta limpia desde HU-15 sin mutar jamás la base de datos desde el navegador.
 * Las pantallas definitivas por estado (`Success`, `Pending`, `Failure`) y limpieza
 * condicional del carrito se completan en `HU-18`.
 */
export function CheckoutResultBridgePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const status = searchParams.get('status') ?? 'pending';
  const orderNumber = searchParams.get('orderNumber');

  const statusMeta =
    status === 'success'
      ? {
          badge: 'Pago recibido en validación',
          variant: 'success' as const,
          title: '¡Gracias por tu compra!',
          description:
            'Estamos verificando la confirmación oficial de Mercado Pago en nuestro servidor.',
        }
      : status === 'failure'
        ? {
            badge: 'Pago no completado',
            variant: 'error' as const,
            title: 'No se pudo completar el pago',
            description:
              'Tu bolsa sigue intacta por si deseas intentar nuevamente con otro medio de pago.',
          }
        : {
            badge: 'Pago pendiente',
            variant: 'warning' as const,
            title: 'Tu pago está en proceso de validación',
            description:
              'Tan pronto Mercado Pago nos notifique el resultado, actualizaremos el estado de tu pedido.',
          };

  return (
    <div className="mx-auto max-w-lg py-12">
      <Card elevation="low" padding={6} width="100%">
        <div className="space-y-5 text-center">
          <div className="flex justify-center">
            <Badge label={statusMeta.badge} variant={statusMeta.variant} />
          </div>

          <div className="space-y-1.5">
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-950">
              {statusMeta.title}
            </h1>
            {orderNumber ? (
              <p className="font-mono text-xs font-semibold text-zinc-600">
                Pedido: {orderNumber}
              </p>
            ) : null}
            <p className="text-sm leading-relaxed text-zinc-600">
              {statusMeta.description}
            </p>
          </div>

          <div className="flex items-start gap-2 rounded-lg bg-[#f5f5f3] p-3 text-left text-xs text-zinc-600">
            {status === 'pending' ? (
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-zinc-800" />
            ) : (
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-zinc-800" />
            )}
            <p>
              Por seguridad, el estado definitivo de tu compra solo se actualiza
              mediante notificación firmada de Mercado Pago en el servidor.
            </p>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            {status === 'failure' ? (
              <Button
                label="Reintentar en checkout"
                variant="primary"
                size="md"
                icon={<ArrowRight className="h-4 w-4" />}
                onClick={() => navigate('/checkout')}
              />
            ) : (
              <Button
                label="Ver mis pedidos"
                variant="primary"
                size="md"
                icon={<ArrowRight className="h-4 w-4" />}
                onClick={() => navigate('/mis-pedidos')}
              />
            )}
            <Button
              label="Seguir explorando"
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

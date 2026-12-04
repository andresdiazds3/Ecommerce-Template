import { Badge, Card, Divider, Skeleton } from '@astryxdesign/core';
import { Image as ImageIcon, ShieldCheck, Truck } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { CartItem, CartSummary } from '@/features/cart/store/cart.store';
import type {
  CheckoutQuoteResponse,
  ServerEvaluatedItem,
} from '@/features/checkout/dto/checkout.dto';
import { formatCOP } from '@/shared/utils/currency';

interface SummaryLineItem {
  variantId: string;
  productName: string;
  variantLabel: string;
  sku: string;
  imageUrl: string | null;
  quantity: number;
  unitBasePrice: number;
  unitFinalPrice: number;
  lineTotal: number;
}

function mapToSummaryLineItem(
  item: ServerEvaluatedItem | CartItem,
): SummaryLineItem {
  return {
    variantId: item.variantId,
    productName: item.productName,
    variantLabel: item.variantLabel,
    sku: item.sku,
    imageUrl: item.imageUrl,
    quantity: item.quantity,
    unitBasePrice: item.unitBasePrice,
    unitFinalPrice: item.unitFinalPrice,
    lineTotal:
      'lineTotal' in item
        ? item.lineTotal
        : item.unitFinalPrice * item.quantity,
  };
}

interface CheckoutOrderSummaryProps {
  localItems: CartItem[];
  localSummary: CartSummary;
  serverQuote: CheckoutQuoteResponse | null;
  isQuoting: boolean;
}

/**
 * Tarjeta lateral de resumen de compra en Checkout (HU-15).
 *
 * Prioriza siempre los valores verificados en PostgreSQL (`serverQuote`) y muestra
 * un esqueleto sutil mientras se refresca la cotización server-side.
 */
export function CheckoutOrderSummary({
  localItems,
  localSummary,
  serverQuote,
  isQuoting,
}: CheckoutOrderSummaryProps) {
  const displayItems = (serverQuote ? serverQuote.items : localItems).map(
    mapToSummaryLineItem,
  );

  const subtotal = serverQuote?.summary.subtotal ?? localSummary.subtotalBase;
  const discountTotal =
    serverQuote?.summary.discountTotal ?? localSummary.discountTotal;
  const shippingCost =
    serverQuote?.summary.shippingCost ?? localSummary.shippingCost;
  const freeShippingRemaining =
    serverQuote?.summary.freeShippingRemaining ??
    localSummary.freeShippingRemaining;
  const total = serverQuote?.summary.total ?? localSummary.total;

  const freeShippingThreshold = serverQuote?.summary.freeShippingThreshold ?? 0;
  const appliedZone = serverQuote?.summary.appliedShippingZone;
  const shippingLabel =
    appliedZone === 'LOCAL'
      ? 'Envío local'
      : appliedZone === 'NATIONAL'
        ? 'Envío nacional'
        : 'Envío';

  return (
    <Card elevation="low" padding={5} width="100%">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-zinc-950">
            Resumen de tu pedido
          </h2>
          {isQuoting ? (
            <Badge label="Verificando..." variant="neutral" />
          ) : serverQuote ? (
            <Badge label="Precios verificados" variant="success" />
          ) : null}
        </div>

        {shippingCost === 0 || freeShippingThreshold > 0 ? (
          <div className="flex items-center gap-2 rounded-lg bg-[#f5f5f3] p-3 text-xs text-zinc-700">
            <Truck className="h-4 w-4 shrink-0 text-zinc-950" />
            {shippingCost === 0 ? (
              <span className="font-medium text-emerald-700">
                ¡Envío gratis incluido en tu compra!
              </span>
            ) : (
              <span>
                Te faltan{' '}
                <span className="font-semibold text-zinc-950">
                  {formatCOP(freeShippingRemaining)}
                </span>{' '}
                para obtener envío gratis.
              </span>
            )}
          </div>
        ) : null}

        <Divider />

        {/* Lista compacta de artículos */}
        <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
          {displayItems.map((item) => {
            const hasDiscount = item.unitFinalPrice < item.unitBasePrice;
            return (
              <div
                key={item.variantId}
                className="flex items-start justify-between gap-3"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div className="relative flex h-14 w-12 shrink-0 items-center justify-center overflow-hidden rounded-md bg-[#f4f4f2]">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.productName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <ImageIcon className="h-4 w-4 text-zinc-400" />
                    )}
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <p className="line-clamp-1 text-xs font-semibold text-zinc-950">
                      {item.productName}
                    </p>
                    <p className="text-[11px] text-zinc-500">
                      {item.variantLabel} · Cant. {item.quantity}
                    </p>
                    <p className="font-mono text-[10px] text-zinc-400">
                      SKU {item.sku}
                    </p>
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  <p className="text-xs font-semibold text-zinc-950">
                    {formatCOP(item.lineTotal)}
                  </p>
                  {hasDiscount ? (
                    <p className="text-[11px] text-zinc-400 line-through">
                      {formatCOP(item.unitBasePrice * item.quantity)}
                    </p>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>

        <div className="text-right">
          <Link
            to="/carrito"
            className="text-xs font-medium text-zinc-600 underline-offset-4 hover:text-zinc-950 hover:underline"
          >
            Editar cantidades en el carrito
          </Link>
        </div>

        <Divider />

        {/* Desglose financiero en COP */}
        {isQuoting && !serverQuote ? (
          <div className="space-y-2">
            <Skeleton width="100%" height={18} />
            <Skeleton width="100%" height={18} />
            <Skeleton width="100%" height={26} />
          </div>
        ) : (
          <div className="space-y-2 text-sm">
            <div className="flex justify-between text-zinc-600">
              <span>Subtotal</span>
              <span>{formatCOP(subtotal)}</span>
            </div>
            {discountTotal > 0 ? (
              <div className="flex justify-between font-medium text-emerald-700">
                <span>Descuentos activos</span>
                <span>-{formatCOP(discountTotal)}</span>
              </div>
            ) : null}
            <div className="flex justify-between text-zinc-600">
              <span>{shippingLabel}</span>
              <span>
                {shippingCost === 0 ? 'Gratis' : formatCOP(shippingCost)}
              </span>
            </div>

            <Divider />

            <div className="flex items-baseline justify-between pt-1">
              <span className="text-sm font-semibold text-zinc-950">
                Total a pagar
              </span>
              <span className="text-xl font-bold text-zinc-950">
                {formatCOP(total)}
              </span>
            </div>
          </div>
        )}

        <div className="flex items-start gap-2 rounded-lg border border-zinc-200 bg-zinc-50/70 p-3 text-[11px] leading-relaxed text-zinc-500">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-zinc-800" />
          <p>
            Al ir a Mercado Pago reservamos tus unidades durante 10 minutos para
            evitar cobros sobre stock agotado. Si vuelves atrás para editar tu
            pedido, tu reserva se libera al instante.
          </p>
        </div>
      </div>
    </Card>
  );
}

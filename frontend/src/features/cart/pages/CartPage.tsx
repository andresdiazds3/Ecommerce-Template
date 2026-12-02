import { Button, Card, Divider } from '@astryxdesign/core';
import {
  ArrowLeft,
  ArrowRight,
  Image as ImageIcon,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  Truck,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { storeConfig } from '@/config/store.config';
import {
  computeCartSummary,
  useCartStore,
} from '@/features/cart/store/cart.store';
import { formatCOP } from '@/shared/utils/currency';

/**
 * Vista completa `/carrito` con resumen de descuentos, envío estimado y gestión de cantidades (HU-13).
 */
export function CartPage() {
  const navigate = useNavigate();
  const { items, updateQuantity, removeItem, clearCart } = useCartStore();
  const summary = computeCartSummary(items);

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-md space-y-5 py-16 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-zinc-100 text-zinc-400">
          <ShoppingBag className="h-6 w-6" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold text-zinc-950">
            Tu carrito está vacío
          </h1>
          <p className="text-sm text-zinc-500">
            Agrega productos desde el catálogo para calcular tu pedido.
          </p>
        </div>
        <div>
          <Button
            label="Explorar catálogo"
            variant="primary"
            size="lg"
            icon={<ArrowRight className="h-4 w-4" />}
            onClick={() => navigate('/catalogo')}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 border-b border-zinc-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.18em] text-zinc-400 uppercase">
            Bolsa de compras
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-zinc-950">
            Tu carrito ({summary.itemCount})
          </h1>
        </div>

        <button
          type="button"
          onClick={clearCart}
          className="self-start text-xs font-medium text-zinc-500 underline-offset-4 hover:text-red-600 hover:underline sm:self-auto"
        >
          Vaciar carrito
        </button>
      </div>

      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        {/* Lista de artículos */}
        <div className="divide-y divide-zinc-200 lg:col-span-8">
          {items.map((item) => {
            const hasDiscount = item.unitFinalPrice < item.unitBasePrice;
            return (
              <div
                key={item.variantId}
                className="flex gap-4 py-5 first:pt-0"
              >
                <Link
                  to={`/producto/${item.productSlug}`}
                  className="flex h-28 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#f4f4f2]"
                >
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.productName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <ImageIcon className="h-5 w-5 text-zinc-400" />
                  )}
                </Link>

                <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <Link
                        to={`/producto/${item.productSlug}`}
                        className="line-clamp-1 text-sm font-semibold text-zinc-950 hover:underline sm:text-base"
                      >
                        {item.productName}
                      </Link>
                      <p className="text-xs text-zinc-500">
                        {item.variantLabel} · SKU {item.sku}
                      </p>
                    </div>

                    <Button
                      label="Quitar producto"
                      variant="ghost"
                      size="sm"
                      icon={<Trash2 className="h-4 w-4" />}
                      isIconOnly
                      onClick={() => removeItem(item.variantId)}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex items-center rounded-lg border border-zinc-200 bg-white">
                      <button
                        type="button"
                        aria-label="Restar unidad"
                        onClick={() =>
                          updateQuantity(item.variantId, item.quantity - 1)
                        }
                        className="flex h-8 w-8 items-center justify-center text-zinc-700 hover:bg-zinc-50"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-[2rem] text-center text-xs font-semibold text-zinc-950">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="Sumar unidad"
                        disabled={item.quantity >= item.maxStock}
                        onClick={() =>
                          updateQuantity(item.variantId, item.quantity + 1)
                        }
                        className="flex h-8 w-8 items-center justify-center text-zinc-700 hover:bg-zinc-50 disabled:opacity-35"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="text-right">
                      <p className="text-sm font-bold text-zinc-950">
                        {formatCOP(item.unitFinalPrice * item.quantity)}
                      </p>
                      {hasDiscount ? (
                        <p className="text-xs text-zinc-400 line-through">
                          {formatCOP(item.unitBasePrice * item.quantity)}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          <div className="pt-5">
            <Button
              label="Seguir comprando"
              variant="ghost"
              size="sm"
              icon={<ArrowLeft className="h-4 w-4" />}
              onClick={() => navigate('/catalogo')}
            />
          </div>
        </div>

        {/* Resumen del pedido */}
        <div className="lg:sticky lg:top-24 lg:col-span-4">
          <Card elevation="low" padding={5} width="100%">
            <div className="space-y-4">
              <h2 className="text-base font-semibold text-zinc-950">
                Resumen del pedido
              </h2>

              <div className="flex items-center gap-2 rounded-lg bg-[#f5f5f3] p-3 text-xs text-zinc-700">
                <Truck className="h-4 w-4 shrink-0 text-zinc-950" />
                {summary.freeShippingRemaining === 0 ? (
                  <span className="font-medium text-emerald-700">
                    ¡Envío gratis aplicado! (compras desde{' '}
                    {formatCOP(storeConfig.freeShippingThresholdCop)})
                  </span>
                ) : (
                  <span>
                    Agrega{' '}
                    <span className="font-semibold text-zinc-950">
                      {formatCOP(summary.freeShippingRemaining)}
                    </span>{' '}
                    más para envío gratis.
                  </span>
                )}
              </div>

              <Divider />

              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-zinc-600">
                  <span>Subtotal</span>
                  <span>{formatCOP(summary.subtotalBase)}</span>
                </div>
                {summary.discountTotal > 0 ? (
                  <div className="flex justify-between font-medium text-emerald-700">
                    <span>Descuentos</span>
                    <span>-{formatCOP(summary.discountTotal)}</span>
                  </div>
                ) : null}
                <div className="flex justify-between text-zinc-600">
                  <span>Envío estimado</span>
                  <span>
                    {summary.shippingCost === 0
                      ? 'Gratis'
                      : formatCOP(summary.shippingCost)}
                  </span>
                </div>
              </div>

              <Divider />

              <div className="flex items-baseline justify-between">
                <span className="text-sm font-semibold text-zinc-950">
                  Total estimado
                </span>
                <span className="text-xl font-bold text-zinc-950">
                  {formatCOP(summary.total)}
                </span>
              </div>

              <Button
                label="Continuar al checkout"
                variant="primary"
                size="lg"
                width="100%"
                icon={<ArrowRight className="h-4 w-4" />}
                onClick={() => navigate('/checkout')}
              />

              <p className="text-[11px] leading-relaxed text-zinc-400">
                Los precios finales y disponibilidad se verifican en el servidor
                al confirmar el pedido.
              </p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

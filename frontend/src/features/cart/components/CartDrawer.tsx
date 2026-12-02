import { Button, Divider, Drawer } from '@astryxdesign/core';
import {
  ArrowRight,
  Image as ImageIcon,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { storeConfig } from '@/config/store.config';
import {
  computeCartSummary,
  useCartStore,
} from '@/features/cart/store/cart.store';
import { formatCOP } from '@/shared/utils/currency';

/**
 * Drawer lateral del carrito persistente (HU-13) construido sobre Meta Astryx `Drawer`.
 */
export function CartDrawer() {
  const navigate = useNavigate();
  const {
    items,
    isDrawerOpen,
    setDrawerOpen,
    updateQuantity,
    removeItem,
  } = useCartStore();

  const summary = computeCartSummary(items);
  const progressPercent = Math.min(
    100,
    Math.round(
      (summary.subtotalFinal / storeConfig.freeShippingThresholdCop) * 100,
    ),
  );

  function handleNavigate(to: string) {
    setDrawerOpen(false);
    navigate(to);
  }

  return (
    <Drawer
      label="Bolsa de compras"
      isOpen={isDrawerOpen}
      onOpenChange={setDrawerOpen}
      side="end"
      width={420}
      padding={5}
    >
      <div className="flex h-full flex-col justify-between gap-5">
        {/* Encabezado */}
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShoppingBag className="h-4 w-4 text-zinc-950" />
              <h2 className="text-base font-semibold text-zinc-950">
                Tu bolsa ({summary.itemCount})
              </h2>
            </div>
            <Button
              label="Cerrar bolsa"
              variant="ghost"
              size="sm"
              icon={<X className="h-4 w-4" />}
              isIconOnly
              onClick={() => setDrawerOpen(false)}
            />
          </div>

          {/* Progreso hacia envío gratis */}
          {items.length > 0 ? (
            <div className="space-y-1.5 rounded-lg bg-[#f5f5f3] p-3">
              <div className="flex items-center gap-2 text-xs text-zinc-700">
                <Truck className="h-3.5 w-3.5 shrink-0 text-zinc-950" />
                {summary.freeShippingRemaining === 0 ? (
                  <span className="font-medium text-emerald-700">
                    ¡Tienes envío gratis en este pedido!
                  </span>
                ) : (
                  <span>
                    Te faltan{' '}
                    <span className="font-semibold text-zinc-950">
                      {formatCOP(summary.freeShippingRemaining)}
                    </span>{' '}
                    para envío gratis
                  </span>
                )}
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200">
                <div
                  className="h-full rounded-full bg-zinc-950 transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          ) : null}

          <Divider />
        </div>

        {/* Lista de productos */}
        <div className="flex-1 overflow-y-auto">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-4 py-12 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100 text-zinc-400">
                <ShoppingBag className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-zinc-950">
                  Tu bolsa está vacía
                </p>
                <p className="text-xs text-zinc-500">
                  Explora el catálogo y agrega tus productos favoritos.
                </p>
              </div>
              <Button
                label="Explorar catálogo"
                variant="primary"
                size="md"
                onClick={() => handleNavigate('/catalogo')}
              />
            </div>
          ) : (
            <div className="divide-y divide-zinc-200">
              {items.map((item) => {
                const hasDiscount = item.unitFinalPrice < item.unitBasePrice;
                return (
                  <div
                    key={item.variantId}
                    className="flex gap-3.5 py-4 first:pt-0"
                  >
                    <Link
                      to={`/producto/${item.productSlug}`}
                      onClick={() => setDrawerOpen(false)}
                      className="flex h-20 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#f4f4f2]"
                    >
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.productName}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <ImageIcon className="h-4 w-4 text-zinc-400" />
                      )}
                    </Link>

                    <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            to={`/producto/${item.productSlug}`}
                            onClick={() => setDrawerOpen(false)}
                            className="line-clamp-1 text-sm font-medium text-zinc-950 hover:underline"
                          >
                            {item.productName}
                          </Link>
                          <p className="text-xs text-zinc-500">
                            {item.variantLabel}
                          </p>
                        </div>

                        <button
                          type="button"
                          aria-label={`Quitar ${item.productName}`}
                          onClick={() => removeItem(item.variantId)}
                          className="text-zinc-400 transition-colors hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <div className="inline-flex items-center rounded-md border border-zinc-200 bg-white">
                          <button
                            type="button"
                            aria-label="Restar unidad"
                            onClick={() =>
                              updateQuantity(item.variantId, item.quantity - 1)
                            }
                            className="flex h-7 w-7 items-center justify-center text-zinc-700 hover:bg-zinc-50"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="min-w-[1.75rem] text-center text-xs font-semibold text-zinc-950">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label="Sumar unidad"
                            disabled={item.quantity >= item.maxStock}
                            onClick={() =>
                              updateQuantity(item.variantId, item.quantity + 1)
                            }
                            className="flex h-7 w-7 items-center justify-center text-zinc-700 hover:bg-zinc-50 disabled:opacity-35"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>

                        <div className="text-right">
                          <p className="text-sm font-semibold text-zinc-950">
                            {formatCOP(item.unitFinalPrice * item.quantity)}
                          </p>
                          {hasDiscount ? (
                            <p className="text-[11px] text-zinc-400 line-through">
                              {formatCOP(item.unitBasePrice * item.quantity)}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Resumen y CTAs */}
        {items.length > 0 ? (
          <div className="space-y-4 border-t border-zinc-200 pt-4">
            <div className="space-y-1.5 text-xs">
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
              <div className="flex justify-between pt-1.5 text-sm font-bold text-zinc-950">
                <span>Total estimado</span>
                <span>{formatCOP(summary.total)}</span>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <Button
                label="Finalizar compra"
                variant="primary"
                size="lg"
                width="100%"
                icon={<ArrowRight className="h-4 w-4" />}
                onClick={() => handleNavigate('/checkout')}
              />
              <Button
                label="Ver carrito completo"
                variant="secondary"
                size="md"
                width="100%"
                onClick={() => handleNavigate('/carrito')}
              />
            </div>
          </div>
        ) : null}
      </div>
    </Drawer>
  );
}

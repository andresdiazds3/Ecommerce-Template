import {
  Badge,
  Button,
  Card,
  Dialog,
  Divider,
  Pagination,
  Skeleton,
} from '@astryxdesign/core';
import {
  ArrowRight,
  Eye,
  MapPin,
  Package,
  ShoppingBag,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { extractApiErrorMessage } from '@/features/auth/api/auth.api';
import { ordersApi } from '@/features/orders/api/orders.api';
import {
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABELS,
  type CustomerOrder,
  type OrdersPagination,
} from '@/features/orders/dto/orders.dto';
import { AlertBanner } from '@/shared/components/ui/AlertBanner';
import { formatCOP } from '@/shared/utils/currency';

/**
 * Portal privado `Mis Pedidos` (HU-14 / RF-09).
 * Protegido por `ProtectedRoute requireVerifiedEmail` y respaldado por vinculación automática
 * de compras realizadas como invitado con el mismo correo verificado.
 */
export function MyOrdersPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState<CustomerOrder | null>(
    null,
  );
  const [state, setState] = useState<{
    loadedPage: number;
    orders: CustomerOrder[];
    linkedGuestOrders: number;
    pagination: OrdersPagination;
    error: string | null;
  }>({
    loadedPage: 0,
    orders: [],
    linkedGuestOrders: 0,
    pagination: { page: 1, limit: 10, total: 0, totalPages: 1 },
    error: null,
  });

  const isLoading = state.loadedPage !== page;

  useEffect(() => {
    let active = true;
    ordersApi
      .listMyOrders(page, 10)
      .then((res) => {
        if (!active) return;
        setState({
          loadedPage: page,
          orders: res.orders,
          linkedGuestOrders: res.linkedGuestOrders,
          pagination: res.pagination,
          error: null,
        });
      })
      .catch((error) => {
        if (!active) return;
        setState((prev) => ({
          ...prev,
          loadedPage: page,
          error: extractApiErrorMessage(error),
        }));
      });

    return () => {
      active = false;
    };
  }, [page]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2 border-b border-zinc-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.18em] text-zinc-400 uppercase">
            Mi cuenta
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-zinc-950">
            Mis Pedidos
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            Consulta el estado, detalle y envíos de todas tus compras en línea o
            por transferencia.
          </p>
        </div>

        {!isLoading ? (
          <Badge
            label={`${state.pagination.total} pedido${state.pagination.total === 1 ? '' : 's'}`}
            variant="neutral"
          />
        ) : null}
      </div>

      {state.linkedGuestOrders > 0 ? (
        <AlertBanner
          variant="success"
          message={`Vinculamos automáticamente ${state.linkedGuestOrders} compra${state.linkedGuestOrders === 1 ? '' : 's'} previa${state.linkedGuestOrders === 1 ? '' : 's'} realizada${state.linkedGuestOrders === 1 ? '' : 's'} como invitado con tu correo.`}
        />
      ) : null}

      {state.error ? (
        <AlertBanner variant="error" message={state.error} />
      ) : null}

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <Skeleton key={idx} width="100%" height={88} />
          ))}
        </div>
      ) : state.orders.length === 0 ? (
        <div className="mx-auto max-w-md space-y-5 rounded-2xl border border-zinc-200 bg-[#fafaf9] px-6 py-16 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white text-zinc-400 shadow-xs">
            <ShoppingBag className="h-5 w-5" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-semibold text-zinc-950">
              Aún no tienes pedidos registrados
            </h2>
            <p className="text-xs leading-relaxed text-zinc-500">
              Cuando realices una compra con tu cuenta o como invitado usando tu
              correo verificado, aparecerá automáticamente aquí.
            </p>
          </div>
          <div>
            <Button
              label="Explorar catálogo"
              variant="primary"
              size="md"
              icon={<ArrowRight className="h-4 w-4" />}
              onClick={() => navigate('/catalogo')}
            />
          </div>
        </div>
      ) : (
        <Card elevation="low" padding={0} width="100%">
          <div className="divide-y divide-zinc-200">
            {state.orders.map((order) => {
              const statusMeta = ORDER_STATUS_META[order.status];
              const totalUnits = order.items.reduce(
                (sum, item) => sum + item.quantity,
                0,
              );

              return (
                <div
                  key={order.id}
                  className="flex flex-col gap-4 px-4 py-4 transition-colors hover:bg-zinc-50/60 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-100 text-zinc-700">
                      <Package className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-mono text-sm font-semibold text-zinc-950">
                          {order.orderNumber}
                        </p>
                        <Badge
                          label={statusMeta.label}
                          variant={statusMeta.variant}
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-zinc-500">
                        <span>
                          {new Date(order.createdAt).toLocaleDateString(
                            'es-CO',
                            {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric',
                            },
                          )}
                        </span>
                        <span>· {PAYMENT_METHOD_LABELS[order.paymentMethod]}</span>
                        <span>
                          · {totalUnits} artículo{totalUnits === 1 ? '' : 's'}
                        </span>
                        <span>· {order.shippingCity}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 pl-13 sm:justify-end sm:pl-0">
                    <div className="text-left sm:text-right">
                      <p className="text-[11px] uppercase tracking-wide text-zinc-400">
                        Total
                      </p>
                      <p className="text-sm font-bold text-zinc-950">
                        {formatCOP(order.total)}
                      </p>
                    </div>
                    <Button
                      label="Ver detalle"
                      variant="secondary"
                      size="sm"
                      icon={<Eye className="h-3.5 w-3.5" />}
                      onClick={() => setSelectedOrder(order)}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {state.pagination.totalPages > 1 ? (
            <div className="flex justify-center border-t border-zinc-200 px-4 py-3">
              <Pagination
                page={state.pagination.page}
                totalPages={state.pagination.totalPages}
                onChange={(nextPage) => setPage(nextPage)}
                size="sm"
                label="Paginación de mis pedidos"
              />
            </div>
          ) : null}
        </Card>
      )}

      {/* Modal de detalle del pedido */}
      <Dialog
        isOpen={Boolean(selectedOrder)}
        onOpenChange={(open) => {
          if (!open) setSelectedOrder(null);
        }}
        purpose="info"
        width={600}
        maxHeight="85dvh"
        padding={5}
      >
        {selectedOrder ? (
          <div className="max-h-[calc(85dvh-2.5rem)] space-y-5 overflow-y-auto pr-1">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-mono text-base font-bold text-zinc-950">
                    {selectedOrder.orderNumber}
                  </h2>
                  <Badge
                    label={ORDER_STATUS_META[selectedOrder.status].label}
                    variant={ORDER_STATUS_META[selectedOrder.status].variant}
                  />
                </div>
                <p className="text-xs text-zinc-500">
                  Realizado el{' '}
                  {new Date(selectedOrder.createdAt).toLocaleString('es-CO')} ·{' '}
                  {PAYMENT_METHOD_LABELS[selectedOrder.paymentMethod]}
                </p>
              </div>
              <Button
                label="Cerrar detalle"
                variant="ghost"
                size="sm"
                icon={<X className="h-4 w-4" />}
                isIconOnly
                onClick={() => setSelectedOrder(null)}
              />
            </div>

            <Divider />

            {/* Envío */}
            <div className="flex items-start gap-2.5 rounded-lg bg-[#f5f5f3] p-3.5 text-xs text-zinc-700">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-zinc-900" />
              <div className="space-y-0.5">
                <p className="font-semibold text-zinc-950">
                  {selectedOrder.customerName}
                </p>
                <p>
                  {selectedOrder.shippingAddress}, {selectedOrder.shippingCity}
                </p>
                {selectedOrder.shippingNotes ? (
                  <p className="text-zinc-500">
                    Nota: {selectedOrder.shippingNotes}
                  </p>
                ) : null}
              </div>
            </div>

            {/* Artículos */}
            <div className="divide-y divide-zinc-200">
              {selectedOrder.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-zinc-950">
                      {item.productName}
                    </p>
                    <p className="text-xs text-zinc-500">
                      {item.variantLabel} · {item.quantity} ×{' '}
                      {formatCOP(item.unitFinalPrice)}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-semibold text-zinc-950">
                    {formatCOP(item.lineTotal)}
                  </p>
                </div>
              ))}
            </div>

            <Divider />

            {/* Totales */}
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-zinc-600">
                <span>Subtotal</span>
                <span>{formatCOP(selectedOrder.subtotal)}</span>
              </div>
              {selectedOrder.discountTotal > 0 ? (
                <div className="flex justify-between font-medium text-emerald-700">
                  <span>Descuentos</span>
                  <span>-{formatCOP(selectedOrder.discountTotal)}</span>
                </div>
              ) : null}
              <div className="flex justify-between text-zinc-600">
                <span>Envío</span>
                <span>
                  {selectedOrder.shippingCost === 0
                    ? 'Gratis'
                    : formatCOP(selectedOrder.shippingCost)}
                </span>
              </div>
              <div className="flex justify-between pt-2 text-sm font-bold text-zinc-950">
                <span>Total pagado</span>
                <span>{formatCOP(selectedOrder.total)}</span>
              </div>
            </div>
          </div>
        ) : null}
      </Dialog>
    </div>
  );
}

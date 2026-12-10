import {
  Button,
  Card,
  Dialog,
  Divider,
  Pagination,
  Skeleton,
  TextArea,
  TextInput,
} from '@astryxdesign/core';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Mail,
  MapPin,
  MessageCircle,
  Package,
  RefreshCw,
  Search,
  ShoppingCart,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { adminOrdersApi } from '@/features/admin/orders/api/adminOrders.api';
import type {
  AdminMutableOrderStatus,
  AdminOrder,
  AdminOrdersSummaryCounts,
} from '@/features/admin/orders/dto/adminOrders.dto';
import { extractApiErrorMessage } from '@/features/auth/api/auth.api';
import {
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABELS,
  type OrderStatus,
  type OrdersPagination,
  type PaymentMethod,
} from '@/features/orders/dto/orders.dto';
import { AlertBanner } from '@/shared/components/ui/AlertBanner';
import {
  StatusTag,
  type StatusTagTone,
} from '@/shared/components/ui/StatusTag';
import { formatCOP } from '@/shared/utils/currency';

function getOrderStatusTone(status: OrderStatus): StatusTagTone {
  switch (status) {
    case 'PAID':
    case 'DELIVERED':
      return 'solid';
    case 'PREPARING':
    case 'SHIPPED':
      return 'emphasis';
    case 'PAID_OUT_OF_STOCK':
    case 'CANCELLED':
      return 'danger';
    default:
      return 'neutral';
  }
}

const STATUS_OPTIONS: Array<{ value: '' | OrderStatus; label: string }> = [
  { value: '', label: 'Todos los estados' },
  { value: 'PENDING_TRANSFER', label: 'Esperando transferencia' },
  { value: 'PAID', label: 'Pagado' },
  { value: 'PENDING', label: 'Pendiente de pago' },
  { value: 'PAID_OUT_OF_STOCK', label: 'Alerta sin stock' },
  { value: 'PREPARING', label: 'En preparación' },
  { value: 'SHIPPED', label: 'Enviado' },
  { value: 'DELIVERED', label: 'Entregado' },
  { value: 'CANCELLED', label: 'Cancelado' },
];

const PAYMENT_OPTIONS: Array<{ value: '' | PaymentMethod; label: string }> = [
  { value: '', label: 'Todos los métodos' },
  { value: 'MERCADO_PAGO', label: 'Mercado Pago' },
  { value: 'BANK_TRANSFER', label: 'Transferencia bancaria' },
  { value: 'CASH_ON_DELIVERY', label: 'Pago contraentrega' },
];

const INITIAL_COUNTS: AdminOrdersSummaryCounts = {
  all: 0,
  pendingTransfer: 0,
  paid: 0,
  paidOutOfStock: 0,
  preparing: 0,
  shipped: 0,
};

interface OrderStatusAction {
  nextStatus: Exclude<AdminMutableOrderStatus, 'CANCELLED'>;
  label: string;
  variant: 'primary' | 'secondary';
}

function getOrderForwardActions(order: AdminOrder): OrderStatusAction[] {
  switch (order.status) {
    case 'PENDING_TRANSFER':
      return [
        {
          nextStatus: 'PAID',
          label: 'Aprobar transferencia',
          variant: 'primary',
        },
      ];
    case 'PENDING':
      return order.paymentMethod === 'CASH_ON_DELIVERY'
        ? [
            {
              nextStatus: 'PREPARING',
              label: 'Pasar a Preparando',
              variant: 'primary',
            },
            {
              nextStatus: 'PAID',
              label: 'Marcar Pagado',
              variant: 'secondary',
            },
          ]
        : [];
    case 'PAID':
      return [
        {
          nextStatus: 'PREPARING',
          label: 'Pasar a Preparando',
          variant: 'primary',
        },
        { nextStatus: 'SHIPPED', label: 'Marcar Enviado', variant: 'secondary' },
        {
          nextStatus: 'DELIVERED',
          label: 'Marcar Entregado',
          variant: 'secondary',
        },
      ];
    case 'PAID_OUT_OF_STOCK':
      return [
        {
          nextStatus: 'PREPARING',
          label: 'Reponer y Preparar',
          variant: 'primary',
        },
      ];
    case 'PREPARING':
      return [
        { nextStatus: 'SHIPPED', label: 'Marcar Enviado', variant: 'primary' },
        {
          nextStatus: 'DELIVERED',
          label: 'Marcar Entregado',
          variant: 'secondary',
        },
      ];
    case 'SHIPPED':
      return [
        {
          nextStatus: 'DELIVERED',
          label: 'Marcar Entregado',
          variant: 'primary',
        },
      ];
    case 'DELIVERED':
    case 'CANCELLED':
      return [];
  }
}

/**
 * Panel administrativo de gestión y filtrado de pedidos (`HU-20`)
 * con botón `Contactar por WhatsApp` en 1 clic y mensaje dinámico (`HU-21`).
 */
export function AdminOrdersPage() {
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<'' | OrderStatus>('');
  const [paymentFilter, setPaymentFilter] = useState<'' | PaymentMethod>('');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const [listState, setListState] = useState<{
    loadedKey: string;
    orders: AdminOrder[];
    counts: AdminOrdersSummaryCounts;
    pagination: OrdersPagination;
    error: string | null;
  }>({
    loadedKey: '',
    orders: [],
    counts: INITIAL_COUNTS,
    pagination: { page: 1, limit: 15, total: 0, totalPages: 1 },
    error: null,
  });

  const [selectedOrder, setSelectedOrder] = useState<AdminOrder | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [adminNoteDraft, setAdminNoteDraft] = useState('');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<{
    variant: 'success' | 'error';
    text: string;
  } | null>(null);

  // Debounce de búsqueda para evitar ráfagas innecesarias al escribir
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Refresco silencioso automático cada 30 s y al volver a la pestaña (pausado si hay modal abierto o pestaña oculta)
  useEffect(() => {
    const interval = setInterval(() => {
      if (!document.hidden && !selectedOrder) {
        setReloadTick((t) => t + 1);
      }
    }, 30_000);

    const handleVisibilityChange = () => {
      if (!document.hidden && !selectedOrder) {
        setReloadTick((t) => t + 1);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [selectedOrder]);

  const filterKey = `${page}|${statusFilter}|${paymentFilter}|${debouncedSearch}`;
  const isLoading = listState.loadedKey !== filterKey;
  const { orders, counts, pagination, error } = listState;

  useEffect(() => {
    let active = true;

    adminOrdersApi
      .list({
        page,
        limit: 15,
        status: statusFilter,
        paymentMethod: paymentFilter,
        search: debouncedSearch,
      })
      .then((res) => {
        if (!active) return;
        setListState({
          loadedKey: filterKey,
          orders: res.orders,
          counts: res.counts,
          pagination: res.pagination,
          error: null,
        });
      })
      .catch((err) => {
        if (!active) return;
        setListState((prev) => ({
          ...prev,
          loadedKey: filterKey,
          error: extractApiErrorMessage(err),
        }));
      });

    return () => {
      active = false;
    };
  }, [page, statusFilter, paymentFilter, debouncedSearch, reloadTick, filterKey]);

  async function handleOpenOrderDetail(order: AdminOrder) {
    setSelectedOrder(order);
    setAdminNoteDraft(order.adminNote ?? '');
    setConfirmCancel(false);
    setActionFeedback(null);
    setIsLoadingDetail(true);
    try {
      const fullOrder = await adminOrdersApi.getById(order.id);
      setSelectedOrder(fullOrder);
      setAdminNoteDraft(fullOrder.adminNote ?? '');
    } catch {
      // Mantiene el resumen ya cargado si falla el refresco de auditoría
    } finally {
      setIsLoadingDetail(false);
    }
  }

  async function handleUpdateOrderStatus(nextStatus: AdminMutableOrderStatus) {
    if (!selectedOrder || isUpdatingStatus) return;
    setActionFeedback(null);
    setIsUpdatingStatus(true);
    try {
      const updated = await adminOrdersApi.updateStatus(selectedOrder.id, {
        status: nextStatus,
        adminNote: adminNoteDraft.trim() || undefined,
      });
      setSelectedOrder(updated);
      setAdminNoteDraft(updated.adminNote ?? '');
      setConfirmCancel(false);
      setListState((prev) => ({
        ...prev,
        orders: prev.orders.map((item) =>
          item.id === updated.id ? { ...item, ...updated } : item,
        ),
      }));
      setReloadTick((t) => t + 1);
      setActionFeedback({
        variant: 'success',
        text:
          nextStatus === 'CANCELLED'
            ? `Pedido ${updated.orderNumber} cancelado correctamente.`
            : `Estado actualizado a "${ORDER_STATUS_META[updated.status].label}".`,
      });
    } catch (err) {
      setActionFeedback({
        variant: 'error',
        text: extractApiErrorMessage(err),
      });
    } finally {
      setIsUpdatingStatus(false);
    }
  }

  function handleQuickStatusFilter(nextStatus: '' | OrderStatus) {
    setStatusFilter(nextStatus);
    setPage(1);
  }

  function handleResetFilters() {
    setStatusFilter('');
    setPaymentFilter('');
    setSearchInput('');
    setDebouncedSearch('');
    setPage(1);
  }

  const hasActiveFilters = Boolean(
    statusFilter || paymentFilter || debouncedSearch,
  );

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col gap-3 border-b border-zinc-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.18em] text-zinc-400 uppercase">
            Operación comercial
          </p>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-semibold tracking-tight text-zinc-950">
            <ShoppingCart className="h-5 w-5" />
            Gestión de Pedidos
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            Filtra pedidos por estado o método de pago y contacta al comprador
            por WhatsApp en 1 clic.
          </p>
        </div>

        <Button
          label="Actualizar"
          variant="secondary"
          size="sm"
          icon={<RefreshCw className="h-3.5 w-3.5" />}
          onClick={() => setReloadTick((n) => n + 1)}
        />
      </div>

      {/* Tarjetas KPI monocromáticas con filtro rápido en 1 clic */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => handleQuickStatusFilter('')}
          className={`rounded-[4px] border p-4 text-left transition-colors ${
            statusFilter === ''
              ? 'border-zinc-950 bg-zinc-950 text-white'
              : 'border-zinc-200 bg-white text-zinc-950 hover:border-zinc-950'
          }`}
        >
          <div className="flex items-center justify-between">
            <p
              className={`font-mono text-[10px] font-medium uppercase tracking-[0.14em] ${
                statusFilter === '' ? 'text-zinc-300' : 'text-zinc-500'
              }`}
            >
              Total pedidos
            </p>
            <span
              className={`font-mono text-[10px] ${
                statusFilter === '' ? 'text-zinc-500' : 'text-zinc-300'
              }`}
            >
              01
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold">{counts.all}</p>
        </button>

        <button
          type="button"
          onClick={() => handleQuickStatusFilter('PENDING_TRANSFER')}
          className={`rounded-[4px] border p-4 text-left transition-colors ${
            statusFilter === 'PENDING_TRANSFER'
              ? 'border-zinc-950 bg-zinc-950 text-white'
              : 'border-zinc-200 bg-white text-zinc-950 hover:border-zinc-950'
          }`}
        >
          <div className="flex items-center justify-between">
            <p
              className={`font-mono text-[10px] font-medium uppercase tracking-[0.14em] ${
                statusFilter === 'PENDING_TRANSFER'
                  ? 'text-zinc-300'
                  : 'text-zinc-500'
              }`}
            >
              Por transferencia
            </p>
            <span
              className={`font-mono text-[10px] ${
                statusFilter === 'PENDING_TRANSFER'
                  ? 'text-zinc-500'
                  : 'text-zinc-300'
              }`}
            >
              02
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold">
            {counts.pendingTransfer}
          </p>
        </button>

        <button
          type="button"
          onClick={() => handleQuickStatusFilter('PAID')}
          className={`rounded-[4px] border p-4 text-left transition-colors ${
            statusFilter === 'PAID'
              ? 'border-zinc-950 bg-zinc-950 text-white'
              : 'border-zinc-200 bg-white text-zinc-950 hover:border-zinc-950'
          }`}
        >
          <div className="flex items-center justify-between">
            <p
              className={`font-mono text-[10px] font-medium uppercase tracking-[0.14em] ${
                statusFilter === 'PAID' ? 'text-zinc-300' : 'text-zinc-500'
              }`}
            >
              Pagados
            </p>
            <span
              className={`font-mono text-[10px] ${
                statusFilter === 'PAID' ? 'text-zinc-500' : 'text-zinc-300'
              }`}
            >
              03
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold">{counts.paid}</p>
        </button>

        <button
          type="button"
          onClick={() => handleQuickStatusFilter('PAID_OUT_OF_STOCK')}
          className={`rounded-[4px] border p-4 text-left transition-colors ${
            statusFilter === 'PAID_OUT_OF_STOCK'
              ? 'border-zinc-950 bg-zinc-950 text-white'
              : counts.paidOutOfStock > 0
                ? 'border-zinc-900 bg-zinc-100 text-zinc-950 hover:bg-zinc-200/70'
                : 'border-zinc-200 bg-white text-zinc-950 hover:border-zinc-950'
          }`}
        >
          <div className="flex items-center justify-between">
            <p
              className={`flex items-center gap-1 font-mono text-[10px] font-medium uppercase tracking-[0.14em] ${
                statusFilter === 'PAID_OUT_OF_STOCK'
                  ? 'text-zinc-300'
                  : 'text-zinc-600'
              }`}
            >
              {counts.paidOutOfStock > 0 ? (
                <AlertTriangle className="h-3.5 w-3.5" />
              ) : null}
              Alerta sin stock
            </p>
            <span
              className={`font-mono text-[10px] ${
                statusFilter === 'PAID_OUT_OF_STOCK'
                  ? 'text-zinc-500'
                  : 'text-zinc-300'
              }`}
            >
              04
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold">
            {counts.paidOutOfStock}
          </p>
        </button>
      </div>

      {/* Barra de búsqueda y filtros */}
      <Card elevation="low" padding={4} width="100%">
        <div className="grid gap-3 md:grid-cols-12 md:items-end">
          <div className="md:col-span-5">
            <TextInput
              label="Buscar pedido o cliente"
              htmlName="searchOrders"
              value={searchInput}
              onChange={(val) => setSearchInput(val)}
              placeholder="HZ-..., nombre, correo, WhatsApp o ciudad"
              startIcon={<Search className="h-4 w-4 text-zinc-400" />}
              size="md"
              width="100%"
            />
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="admin-orders-status-filter"
              className="mb-1.5 block text-xs font-medium text-zinc-700"
            >
              Estado
            </label>
            <select
              id="admin-orders-status-filter"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as '' | OrderStatus);
                setPage(1);
              }}
              className="h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value || 'all'} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="admin-orders-payment-filter"
              className="mb-1.5 block text-xs font-medium text-zinc-700"
            >
              Método de pago
            </label>
            <select
              id="admin-orders-payment-filter"
              value={paymentFilter}
              onChange={(e) => {
                setPaymentFilter(e.target.value as '' | PaymentMethod);
                setPage(1);
              }}
              className="h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
            >
              {PAYMENT_OPTIONS.map((opt) => (
                <option key={opt.value || 'all'} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-1">
            {hasActiveFilters ? (
              <Button
                label="Limpiar"
                variant="ghost"
                size="sm"
                width="100%"
                onClick={handleResetFilters}
              />
            ) : null}
          </div>
        </div>
      </Card>

      {error ? <AlertBanner variant="error" message={error} /> : null}

      {/* Listado de pedidos */}
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} width="100%" height={84} />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <Card elevation="low" padding={6} width="100%">
          <div className="space-y-2 py-8 text-center">
            <Package className="mx-auto h-8 w-8 text-zinc-400" />
            <p className="text-sm font-semibold text-zinc-950">
              No se encontraron pedidos con estos filtros
            </p>
            <p className="text-xs text-zinc-500">
              {hasActiveFilters
                ? 'Prueba quitando algún filtro o ajustando tu búsqueda.'
                : 'Cuando los clientes realicen compras aparecerán aquí.'}
            </p>
          </div>
        </Card>
      ) : (
        <Card elevation="low" padding={0} width="100%">
          <div className="divide-y divide-zinc-200">
            {orders.map((order) => {
              const statusMeta = ORDER_STATUS_META[order.status];
              const totalUnits = order.items.reduce(
                (sum, item) => sum + item.quantity,
                0,
              );

              return (
                <div
                  key={order.id}
                  className="flex flex-col gap-4 px-4 py-4 transition-colors hover:bg-zinc-50/70 lg:flex-row lg:items-center lg:justify-between lg:px-5"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-zinc-950">
                        {order.orderNumber}
                      </span>
                      <StatusTag
                        label={statusMeta.label}
                        tone={getOrderStatusTone(order.status)}
                        showIndicator
                      />
                      <StatusTag
                        label={PAYMENT_METHOD_LABELS[order.paymentMethod]}
                        tone="subtle"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-zinc-600">
                      <span className="font-medium text-zinc-950">
                        {order.customerName}
                      </span>
                      <span>· {order.customerEmail}</span>
                      <span className="font-mono">+{order.whatsappPhone}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-zinc-500">
                      <span>
                        {new Date(order.createdAt).toLocaleString('es-CO', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                      <span>· {order.shippingCity}</span>
                      <span>
                        · {totalUnits} unidad{totalUnits === 1 ? '' : 'es'}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 lg:justify-end">
                    <div className="text-left lg:text-right">
                      <p className="text-[11px] uppercase tracking-wide text-zinc-400">
                        Total
                      </p>
                      <p className="text-sm font-bold text-zinc-950">
                        {formatCOP(order.total)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={order.whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-zinc-950 bg-zinc-950 px-3 text-xs font-medium text-white transition-colors hover:bg-zinc-800"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        WhatsApp
                      </a>

                      <Button
                        label="Detalle"
                        variant="secondary"
                        size="sm"
                        icon={<Eye className="h-3.5 w-3.5" />}
                        onClick={() => void handleOpenOrderDetail(order)}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {pagination.totalPages > 1 ? (
            <div className="flex justify-center border-t border-zinc-200 px-4 py-3">
              <Pagination
                page={pagination.page}
                totalPages={pagination.totalPages}
                onChange={(nextPage) => setPage(nextPage)}
                size="sm"
                label="Paginación de pedidos administrativos"
              />
            </div>
          ) : null}
        </Card>
      )}

      {/* Modal de detalle completo + botón Contactar por WhatsApp */}
      <Dialog
        isOpen={Boolean(selectedOrder)}
        onOpenChange={(open) => {
          if (!open) setSelectedOrder(null);
        }}
        purpose="info"
        width={640}
        maxHeight="88dvh"
        padding={5}
      >
        {selectedOrder ? (
          <div className="max-h-[calc(88dvh-2.5rem)] space-y-5 overflow-y-auto pr-1">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-mono text-base font-bold text-zinc-950">
                    {selectedOrder.orderNumber}
                  </h2>
                  <StatusTag
                    label={ORDER_STATUS_META[selectedOrder.status].label}
                    tone={getOrderStatusTone(selectedOrder.status)}
                    showIndicator
                  />
                  <StatusTag
                    label={PAYMENT_METHOD_LABELS[selectedOrder.paymentMethod]}
                    tone="subtle"
                  />
                </div>
                <p className="text-xs text-zinc-500">
                  Creado el{' '}
                  {new Date(selectedOrder.createdAt).toLocaleString('es-CO')}
                  {selectedOrder.paidAt
                    ? ` · Pagado el ${new Date(selectedOrder.paidAt).toLocaleString('es-CO')}`
                    : ''}
                </p>
              </div>
              <Button
                label="Cerrar"
                variant="ghost"
                size="sm"
                icon={<X className="h-4 w-4" />}
                isIconOnly
                onClick={() => setSelectedOrder(null)}
              />
            </div>

            {selectedOrder.adminNote ? (
              <AlertBanner variant="info" message={selectedOrder.adminNote} />
            ) : null}

            {/* Acción destacada HU-21: Contactar por WhatsApp en 1 clic */}
            <a
              href={selectedOrder.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-[4px] bg-zinc-950 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-800"
            >
              <MessageCircle className="h-4 w-4" />
              Contactar a {selectedOrder.customerName.split(' ')[0]} por
              WhatsApp (+{selectedOrder.whatsappPhone})
            </a>

            <Divider />

            {/* Datos del comprador y dirección */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex items-start gap-2.5 rounded-lg bg-[#f5f5f3] p-3 text-xs text-zinc-700">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-zinc-900" />
                <div className="min-w-0 space-y-0.5">
                  <p className="font-semibold text-zinc-950">
                    {selectedOrder.customerName}
                  </p>
                  <p className="truncate">{selectedOrder.customerEmail}</p>
                  <p className="font-mono text-zinc-600">
                    +{selectedOrder.whatsappPhone}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-lg bg-[#f5f5f3] p-3 text-xs text-zinc-700">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-zinc-900" />
                <div className="space-y-0.5">
                  <p className="font-semibold text-zinc-950">
                    {selectedOrder.shippingCity}
                  </p>
                  <p>{selectedOrder.shippingAddress}</p>
                  {selectedOrder.shippingNotes ? (
                    <p className="text-zinc-500">
                      Nota: {selectedOrder.shippingNotes}
                    </p>
                  ) : null}
                </div>
              </div>
            </div>

            {/* Artículos */}
            <div className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 px-3.5">
              {selectedOrder.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-zinc-950">
                      {item.productName}
                    </p>
                    <p className="text-xs text-zinc-500">
                      {item.variantLabel} · SKU {item.sku} · {item.quantity} ×{' '}
                      {formatCOP(item.unitFinalPrice)}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-semibold text-zinc-950">
                    {formatCOP(item.lineTotal)}
                  </p>
                </div>
              ))}
            </div>

            {/* Totales */}
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-zinc-600">
                <span>Subtotal</span>
                <span>{formatCOP(selectedOrder.subtotal)}</span>
              </div>
              {selectedOrder.discountTotal > 0 ? (
                <div className="flex justify-between font-medium text-zinc-950">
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
              <div className="flex justify-between border-t border-zinc-200 pt-2 text-sm font-bold text-zinc-950">
                <span>Total</span>
                <span>{formatCOP(selectedOrder.total)}</span>
              </div>
            </div>

            {/* Gestión de estado logístico, aprobación y cancelación ACID (HU-22) */}
            {selectedOrder.status !== 'DELIVERED' &&
            selectedOrder.status !== 'CANCELLED' ? (
              <div className="space-y-3 rounded-lg border border-zinc-200 bg-white p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-zinc-950">
                    <Truck className="h-3.5 w-3.5" />
                    Gestión del pedido
                  </p>
                  <span className="text-[11px] text-zinc-500">
                    Acciones disponibles
                  </span>
                </div>

                {actionFeedback ? (
                  <AlertBanner
                    variant={actionFeedback.variant}
                    message={actionFeedback.text}
                  />
                ) : null}

                <TextArea
                  label="Nota interna (opcional)"
                  htmlName="orderAdminNote"
                  isOptional
                  rows={2}
                  size="md"
                  width="100%"
                  maxLength={500}
                  htmlMaxLength={500}
                  value={adminNoteDraft}
                  onChange={(val) => setAdminNoteDraft(val)}
                  placeholder="Ej. Comprobante Bancolombia #1234, número de guía Coordinadora o motivo de cancelación..."
                  isDisabled={isUpdatingStatus}
                />

                <div className="flex flex-wrap items-center gap-2">
                  {getOrderForwardActions(selectedOrder).map((action) => (
                    <Button
                      key={action.nextStatus}
                      label={action.label}
                      variant={action.variant}
                      size="sm"
                      icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                      isLoading={isUpdatingStatus}
                      onClick={() =>
                        void handleUpdateOrderStatus(action.nextStatus)
                      }
                    />
                  ))}

                  {!confirmCancel ? (
                    <Button
                      label="Cancelar pedido"
                      variant="destructive"
                      size="sm"
                      icon={<XCircle className="h-3.5 w-3.5" />}
                      isDisabled={isUpdatingStatus}
                      onClick={() => setConfirmCancel(true)}
                    />
                  ) : null}
                </div>

                {confirmCancel ? (
                  <div className="space-y-2 rounded-[4px] border border-zinc-900 bg-zinc-50 p-3 text-xs text-zinc-900">
                    <p className="font-semibold">
                      ¿Confirmas cancelar el pedido {selectedOrder.orderNumber}?
                    </p>
                    <p className="text-red-800">
                      {selectedOrder.stockDeducted
                        ? 'Las unidades reservadas/descontadas se restaurarán automáticamente al inventario en PostgreSQL.'
                        : 'Esta acción marcará el pedido como Cancelado de forma permanente.'}
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Button
                        label="Sí, cancelar pedido"
                        variant="destructive"
                        size="sm"
                        isLoading={isUpdatingStatus}
                        onClick={() => void handleUpdateOrderStatus('CANCELLED')}
                      />
                      <Button
                        label="No, volver"
                        variant="secondary"
                        size="sm"
                        isDisabled={isUpdatingStatus}
                        onClick={() => setConfirmCancel(false)}
                      />
                    </div>
                  </div>
                ) : null}
              </div>
            ) : actionFeedback ? (
              <AlertBanner
                variant={actionFeedback.variant}
                message={actionFeedback.text}
              />
            ) : null}

            {/* Auditoría de pasarela / inventario */}
            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-[11px] text-zinc-600">
              <p>
                <strong>Inventario descontado/reservado:</strong>{' '}
                {selectedOrder.stockDeducted ? 'Sí' : 'No'}
              </p>
              {selectedOrder.mpPreferenceId ? (
                <p className="mt-0.5 font-mono">
                  Orden MP: {selectedOrder.mpPreferenceId}
                </p>
              ) : null}
              {selectedOrder.mpPaymentId ? (
                <p className="mt-0.5 font-mono">
                  Pago MP: {selectedOrder.mpPaymentId}
                </p>
              ) : null}
              {isLoadingDetail ? (
                <p className="mt-1 text-zinc-400">
                  Cargando historial de eventos...
                </p>
              ) : selectedOrder.webhookEvents &&
                selectedOrder.webhookEvents.length > 0 ? (
                <div className="mt-2 border-t border-zinc-200 pt-2">
                  <p className="font-semibold text-zinc-800">
                    Webhooks registrados ({selectedOrder.webhookEvents.length}):
                  </p>
                  <ul className="mt-1 space-y-0.5">
                    {selectedOrder.webhookEvents.map((ev) => (
                      <li key={ev.id} className="font-mono">
                        {ev.topic} → {ev.mpStatus} (
                        {new Date(ev.processedAt).toLocaleString('es-CO')})
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </Dialog>
    </div>
  );
}

export type OrderStatus =
  | 'PENDING'
  | 'PENDING_TRANSFER'
  | 'PAID'
  | 'PAID_OUT_OF_STOCK'
  | 'PREPARING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED';

export type PaymentMethod =
  | 'MERCADO_PAGO'
  | 'BANK_TRANSFER'
  | 'CASH_ON_DELIVERY';

export interface CustomerOrderLineItem {
  id: string;
  productName: string;
  variantLabel: string;
  sku: string;
  unitBasePrice: number;
  unitFinalPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface CustomerOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  whatsappPhone: string;
  shippingAddress: string;
  shippingCity: string;
  shippingNotes: string | null;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  subtotal: number;
  discountTotal: number;
  shippingCost: number;
  total: number;
  paidAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  items: CustomerOrderLineItem[];
}

export interface OrdersPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; variant: 'neutral' | 'info' | 'warning' | 'success' | 'error' }
> = {
  PENDING: { label: 'Pendiente de pago', variant: 'warning' },
  PENDING_TRANSFER: { label: 'Esperando transferencia', variant: 'warning' },
  PAID: { label: 'Pagado', variant: 'success' },
  PAID_OUT_OF_STOCK: { label: 'Pago en revisión de stock', variant: 'warning' },
  PREPARING: { label: 'En preparación', variant: 'info' },
  SHIPPED: { label: 'Enviado', variant: 'info' },
  DELIVERED: { label: 'Entregado', variant: 'success' },
  CANCELLED: { label: 'Cancelado', variant: 'error' },
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  MERCADO_PAGO: 'Mercado Pago',
  BANK_TRANSFER: 'Transferencia bancaria',
  CASH_ON_DELIVERY: 'Pago contraentrega',
};

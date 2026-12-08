import type {
  CustomerOrder,
  OrderStatus,
  OrdersPagination,
  PaymentMethod,
} from '@/features/orders/dto/orders.dto';

export interface AdminOrderWebhookLog {
  id: string;
  topic: string;
  mpStatus: string;
  processedAt: string;
}

export interface AdminOrder extends CustomerOrder {
  stockDeducted: boolean;
  mpPreferenceId: string | null;
  mpPaymentId: string | null;
  adminNote: string | null;
  updatedAt: string;
  user: {
    id: string;
    email: string;
    fullName: string;
  } | null;
  /** Enlace oficial `https://wa.me/{tel}?text={mensaje}` pre-generado por el servidor (HU-21). */
  whatsappUrl: string;
  webhookEvents?: AdminOrderWebhookLog[];
}

export interface AdminOrdersSummaryCounts {
  all: number;
  pendingTransfer: number;
  paid: number;
  paidOutOfStock: number;
  preparing: number;
  shipped: number;
}

export interface AdminOrdersFilters {
  page?: number;
  limit?: number;
  status?: OrderStatus | '';
  paymentMethod?: PaymentMethod | '';
  search?: string;
}

export interface AdminOrdersListResponse {
  orders: AdminOrder[];
  counts: AdminOrdersSummaryCounts;
  pagination: OrdersPagination;
}

export type AdminMutableOrderStatus =
  | 'PAID'
  | 'PREPARING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED';

export interface UpdateAdminOrderStatusPayload {
  status: AdminMutableOrderStatus;
  adminNote?: string | null;
}

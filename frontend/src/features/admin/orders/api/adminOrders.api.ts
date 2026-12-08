import type {
  AdminOrder,
  AdminOrdersFilters,
  AdminOrdersListResponse,
  UpdateAdminOrderStatusPayload,
} from '@/features/admin/orders/dto/adminOrders.dto';
import { httpClient } from '@/shared/api/httpClient';

interface ApiSuccessEnvelope<T> {
  success: true;
  data: T;
}

/**
 * Cliente HTTP del panel administrativo de pedidos (`HU-20` & `HU-21`).
 */
export const adminOrdersApi = {
  async list(filters: AdminOrdersFilters): Promise<AdminOrdersListResponse> {
    const params: Record<string, string | number> = {
      page: filters.page ?? 1,
      limit: filters.limit ?? 15,
    };
    if (filters.status) params.status = filters.status;
    if (filters.paymentMethod) params.paymentMethod = filters.paymentMethod;
    if (filters.search?.trim()) params.search = filters.search.trim();

    const { data } = await httpClient.get<
      ApiSuccessEnvelope<AdminOrdersListResponse>
    >('/api/admin/orders', { params });
    return data.data;
  },

  async getById(orderId: string): Promise<AdminOrder> {
    const { data } = await httpClient.get<
      ApiSuccessEnvelope<{ order: AdminOrder }>
    >(`/api/admin/orders/${orderId}`);
    return data.data.order;
  },

  async updateStatus(
    orderId: string,
    payload: UpdateAdminOrderStatusPayload,
  ): Promise<AdminOrder> {
    const { data } = await httpClient.patch<
      ApiSuccessEnvelope<{ order: AdminOrder }>
    >(`/api/admin/orders/${orderId}/status`, payload);
    return data.data.order;
  },
};

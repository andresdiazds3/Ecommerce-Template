import { httpClient } from '@/shared/api/httpClient';
import type {
  CustomerOrder,
  OrdersPagination,
} from '@/features/orders/dto/orders.dto';

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
}

export const ordersApi = {
  async listMyOrders(
    page = 1,
    limit = 10,
  ): Promise<{
    orders: CustomerOrder[];
    linkedGuestOrders: number;
    pagination: OrdersPagination;
  }> {
    const { data } = await httpClient.get<
      ApiEnvelope<{
        orders: CustomerOrder[];
        linkedGuestOrders: number;
        pagination: OrdersPagination;
      }>
    >('/api/orders/me', { params: { page, limit } });
    return data.data;
  },

  async getMyOrderById(id: string): Promise<CustomerOrder> {
    const { data } = await httpClient.get<
      ApiEnvelope<{ order: CustomerOrder }>
    >(`/api/orders/me/${id}`);
    return data.data.order;
  },
};

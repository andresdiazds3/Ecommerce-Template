import { httpClient } from '@/shared/api/httpClient';
import type {
  AdminUserItem,
  CreateAdminFormValues,
} from '@/features/admin/users/dto/adminUsers.dto';

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
}

export const adminUsersApi = {
  async list(): Promise<AdminUserItem[]> {
    const { data } = await httpClient.get<ApiEnvelope<{ admins: AdminUserItem[] }>>(
      '/api/admin/users',
    );
    return data.data.admins;
  },

  async create(
    payload: CreateAdminFormValues,
  ): Promise<{ admin: AdminUserItem; promoted: boolean; message: string }> {
    const cleanPayload = {
      ...payload,
      phone: payload.phone ? payload.phone : undefined,
    };
    const { data } = await httpClient.post<
      ApiEnvelope<{ admin: AdminUserItem; promoted: boolean; message: string }>
    >('/api/admin/users', cleanPayload);
    return data.data;
  },

  async updateStatus(id: string, isActive: boolean): Promise<AdminUserItem> {
    const { data } = await httpClient.patch<ApiEnvelope<{ admin: AdminUserItem }>>(
      `/api/admin/users/${id}/status`,
      { isActive },
    );
    return data.data.admin;
  },
};

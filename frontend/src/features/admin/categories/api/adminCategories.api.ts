import { httpClient } from '@/shared/api/httpClient';
import type {
  AdminCategoryItem,
  CategoryFormValues,
} from '@/features/admin/categories/dto/adminCategories.dto';

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
}

export const adminCategoriesApi = {
  async list(): Promise<AdminCategoryItem[]> {
    const { data } = await httpClient.get<
      ApiEnvelope<{ categories: AdminCategoryItem[] }>
    >('/api/admin/categories');
    return data.data.categories;
  },

  async create(payload: CategoryFormValues): Promise<AdminCategoryItem> {
    const { data } = await httpClient.post<
      ApiEnvelope<{ category: AdminCategoryItem }>
    >('/api/admin/categories', payload);
    return data.data.category;
  },

  async update(
    id: string,
    payload: CategoryFormValues,
  ): Promise<AdminCategoryItem> {
    const { data } = await httpClient.put<
      ApiEnvelope<{ category: AdminCategoryItem }>
    >(`/api/admin/categories/${id}`, payload);
    return data.data.category;
  },

  async updateStatus(
    id: string,
    isActive: boolean,
  ): Promise<AdminCategoryItem> {
    const { data } = await httpClient.patch<
      ApiEnvelope<{ category: AdminCategoryItem }>
    >(`/api/admin/categories/${id}/status`, { isActive });
    return data.data.category;
  },

  async remove(id: string): Promise<{ message: string }> {
    const { data } = await httpClient.delete<ApiEnvelope<{ message: string }>>(
      `/api/admin/categories/${id}`,
    );
    return data.data;
  },
};

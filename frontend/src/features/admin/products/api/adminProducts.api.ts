import { httpClient } from '@/shared/api/httpClient';
import type {
  AdminProductFilters,
  AdminProductImage,
  AdminProductItem,
  AdminProductVariant,
  ProductFormValues,
  UpdateProductDiscountPayload,
  VariantFormValues,
} from '@/features/admin/products/dto/adminProducts.dto';

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
}

export const adminProductsApi = {
  async list(filters: AdminProductFilters = {}): Promise<AdminProductItem[]> {
    const params: Record<string, string> = {};
    if (filters.search?.trim()) params.search = filters.search.trim();
    if (filters.categoryId) params.categoryId = filters.categoryId;
    if (filters.isActive) params.isActive = filters.isActive;

    const { data } = await httpClient.get<
      ApiEnvelope<{ products: AdminProductItem[] }>
    >('/api/admin/products', { params });
    return data.data.products;
  },

  async create(payload: ProductFormValues): Promise<AdminProductItem> {
    const { data } = await httpClient.post<
      ApiEnvelope<{ product: AdminProductItem }>
    >('/api/admin/products', payload);
    return data.data.product;
  },

  async update(
    id: string,
    payload: ProductFormValues,
  ): Promise<AdminProductItem> {
    const { data } = await httpClient.put<
      ApiEnvelope<{ product: AdminProductItem }>
    >(`/api/admin/products/${id}`, payload);
    return data.data.product;
  },

  async updateStatus(
    id: string,
    isActive: boolean,
  ): Promise<AdminProductItem> {
    const { data } = await httpClient.patch<
      ApiEnvelope<{ product: AdminProductItem }>
    >(`/api/admin/products/${id}/status`, { isActive });
    return data.data.product;
  },

  async updateDiscount(
    id: string,
    payload: UpdateProductDiscountPayload,
  ): Promise<AdminProductItem> {
    const { data } = await httpClient.patch<
      ApiEnvelope<{ product: AdminProductItem }>
    >(`/api/admin/products/${id}/discount`, payload);
    return data.data.product;
  },

  async remove(id: string): Promise<{ message: string }> {
    const { data } = await httpClient.delete<ApiEnvelope<{ message: string }>>(
      `/api/admin/products/${id}`,
    );
    return data.data;
  },

  async addVariant(
    productId: string,
    payload: VariantFormValues,
  ): Promise<AdminProductVariant> {
    const { data } = await httpClient.post<
      ApiEnvelope<{ variant: AdminProductVariant }>
    >(`/api/admin/products/${productId}/variants`, payload);
    return data.data.variant;
  },

  async updateVariant(
    productId: string,
    variantId: string,
    payload: VariantFormValues,
  ): Promise<AdminProductVariant> {
    const { data } = await httpClient.put<
      ApiEnvelope<{ variant: AdminProductVariant }>
    >(`/api/admin/products/${productId}/variants/${variantId}`, payload);
    return data.data.variant;
  },

  async updateVariantStock(
    productId: string,
    variantId: string,
    stock: number,
  ): Promise<AdminProductVariant> {
    const { data } = await httpClient.patch<
      ApiEnvelope<{ variant: AdminProductVariant }>
    >(`/api/admin/products/${productId}/variants/${variantId}/stock`, {
      stock,
    });
    return data.data.variant;
  },

  async updateVariantStatus(
    productId: string,
    variantId: string,
    isActive: boolean,
  ): Promise<AdminProductVariant> {
    const { data } = await httpClient.patch<
      ApiEnvelope<{ variant: AdminProductVariant }>
    >(`/api/admin/products/${productId}/variants/${variantId}/status`, {
      isActive,
    });
    return data.data.variant;
  },

  async removeVariant(
    productId: string,
    variantId: string,
  ): Promise<{ message: string }> {
    const { data } = await httpClient.delete<ApiEnvelope<{ message: string }>>(
      `/api/admin/products/${productId}/variants/${variantId}`,
    );
    return data.data;
  },

  async uploadImage(
    productId: string,
    file: File,
    color?: string | null,
  ): Promise<{ image: AdminProductImage; images: AdminProductImage[] }> {
    const formData = new FormData();
    formData.append('image', file);
    if (color?.trim()) {
      formData.append('color', color.trim());
    }

    const { data } = await httpClient.post<
      ApiEnvelope<{ image: AdminProductImage; images: AdminProductImage[] }>
    >(`/api/admin/products/${productId}/images`, formData, {
      timeout: 30_000,
    });
    return data.data;
  },

  async updateImageColor(
    productId: string,
    imageId: string,
    color: string | null,
  ): Promise<AdminProductImage[]> {
    const { data } = await httpClient.patch<
      ApiEnvelope<{ images: AdminProductImage[] }>
    >(`/api/admin/products/${productId}/images/${imageId}`, { color });
    return data.data.images;
  },

  async setPrimaryImage(
    productId: string,
    imageId: string,
  ): Promise<AdminProductImage[]> {
    const { data } = await httpClient.patch<
      ApiEnvelope<{ images: AdminProductImage[] }>
    >(`/api/admin/products/${productId}/images/${imageId}/primary`);
    return data.data.images;
  },

  async removeImage(
    productId: string,
    imageId: string,
  ): Promise<{ message: string; images: AdminProductImage[] }> {
    const { data } = await httpClient.delete<
      ApiEnvelope<{ message: string; images: AdminProductImage[] }>
    >(`/api/admin/products/${productId}/images/${imageId}`);
    return data.data;
  },
};

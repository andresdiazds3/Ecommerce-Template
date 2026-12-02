import { httpClient } from '@/shared/api/httpClient';
import type {
  CatalogPagination,
  CatalogQueryParams,
  PublicCategory,
  PublicProduct,
} from '@/features/catalog/dto/catalog.dto';

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
}

export const catalogApi = {
  async listCategories(): Promise<PublicCategory[]> {
    const { data } = await httpClient.get<
      ApiEnvelope<{ categories: PublicCategory[] }>
    >('/api/categories');
    return data.data.categories;
  },

  async listProducts(
    filters: CatalogQueryParams = {},
  ): Promise<{ products: PublicProduct[]; pagination: CatalogPagination }> {
    const params: Record<string, string | number> = {};
    if (filters.search?.trim()) params.search = filters.search.trim();
    if (filters.category) params.category = filters.category;
    if (filters.onSale) params.onSale = 'true';
    if (filters.sort) params.sort = filters.sort;
    if (filters.page) params.page = filters.page;
    if (filters.limit) params.limit = filters.limit;

    const { data } = await httpClient.get<
      ApiEnvelope<{ products: PublicProduct[]; pagination: CatalogPagination }>
    >('/api/products', { params });
    return data.data;
  },

  async getProductBySlug(slug: string): Promise<PublicProduct> {
    const { data } = await httpClient.get<
      ApiEnvelope<{ product: PublicProduct }>
    >(`/api/products/${encodeURIComponent(slug)}`);
    return data.data.product;
  },
};

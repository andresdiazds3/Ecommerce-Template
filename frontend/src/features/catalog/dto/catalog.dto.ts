export interface PublicCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
}

export interface PublicProductImage {
  id: string;
  url: string;
  color: string | null;
  isPrimary: boolean;
  sortOrder: number;
}

export interface PublicProductVariant {
  id: string;
  sku: string;
  color: string | null;
  size: string | null;
  attributes?: Record<string, string>;
  label: string;
  priceOverride: number | null;
  applyDiscount?: boolean;
  stock: number;
  pricing: PublicProductPricing;
}

export interface PublicProductPricing {
  basePrice: number;
  effectivePrice: number;
  discountAmount: number;
  discountPercent: number;
  hasActiveDiscount: boolean;
}

export interface PublicProduct {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  basePrice: number;
  discountPercent: number | null;
  salePrice: number | null;
  isOnSale: boolean;
  variantAxes?: string[];
  createdAt: string;
  category: {
    id: string;
    name: string;
    slug: string;
  } | null;
  images: PublicProductImage[];
  variants: PublicProductVariant[];
  pricing: PublicProductPricing;
  hasVariantPricing: boolean;
  hasPartialDiscount?: boolean;
  minEffectivePrice: number;
  hasStock: boolean;
  trackInventory?: boolean;
  enableCategories?: boolean;
}

export interface CatalogPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export type CatalogSort = 'newest' | 'price_asc' | 'price_desc';

export interface CatalogQueryParams {
  search?: string;
  category?: string;
  onSale?: boolean;
  sort?: CatalogSort;
  page?: number;
  limit?: number;
}

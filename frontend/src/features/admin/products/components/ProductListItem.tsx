import { Button, Switch } from '@astryxdesign/core';
import {
  Boxes,
  ChevronDown,
  ChevronRight,
  Image as ImageIcon,
  ImagePlus,
  Pencil,
  Percent,
  Trash2,
} from 'lucide-react';
import type { ReactNode } from 'react';
import {
  getActiveProductStock,
  hasConfiguredDiscount,
  hasProductOrders,
  type AdminProductItem,
} from '@/features/admin/products/dto/adminProducts.dto';
import { StatusTag, type StatusTagTone } from '@/shared/components/ui/StatusTag';
import { formatCOP } from '@/shared/utils/currency';

interface ProductListItemProps {
  product: AdminProductItem;
  trackInventory: boolean;
  enableCategories: boolean;
  isBusy: boolean;
  isVariantsExpanded: boolean;
  onToggleVariants: (productId: string) => void;
  onOpenImages: (productId: string) => void;
  onOpenDiscount: (productId: string) => void;
  onQuickToggleSale: (product: AdminProductItem, nextIsOnSale: boolean) => void;
  onEdit: (product: AdminProductItem) => void;
  onToggleStatus: (product: AdminProductItem) => void;
  onRequestDelete: (product: AdminProductItem) => void;
  expandedContent?: ReactNode;
}

/**
 * Fila expandible de producto a ancho completo:
 * - Cabecera con miniatura R2, título, badges, precio COP, stock e interruptor 1-clic.
 * - Botones que abren modales emergentes (Fotos, Oferta, Editar, Eliminar) y desprendible inline de Variantes.
 */
export function ProductListItem({
  product,
  trackInventory,
  enableCategories,
  isBusy,
  isVariantsExpanded,
  onToggleVariants,
  onOpenImages,
  onOpenDiscount,
  onQuickToggleSale,
  onEdit,
  onToggleStatus,
  onRequestDelete,
  expandedContent,
}: ProductListItemProps) {
  const productStock = getActiveProductStock(product);
  const linkedToOrders = hasProductOrders(product);
  const canQuickToggleSale = hasConfiguredDiscount(product);
  const primaryImage =
    product.images.find((img) => img.isPrimary) ?? product.images[0] ?? null;

  const hasVariantPriceOverrides = product.variants.some(
    (v) => v.isActive && v.priceOverride != null,
  );
  const minEffectivePrice = hasVariantPriceOverrides
    ? Math.min(
        ...product.variants
          .filter((v) => v.isActive)
          .map((v) => v.priceOverride ?? product.basePrice),
      )
    : product.pricing.effectivePrice;

  const discountedVariantsCount = product.variants.filter(
    (v) => v.applyDiscount,
  ).length;
  const isPartialDiscount =
    product.variants.length > 0 &&
    discountedVariantsCount > 0 &&
    discountedVariantsCount < product.variants.length;

  const stockBadgeTone: StatusTagTone =
    productStock === 0 ? 'danger' : productStock <= 5 ? 'emphasis' : 'neutral';

  return (
    <div
      className={`transition-colors ${
        isVariantsExpanded ? 'bg-zinc-50/70' : 'hover:bg-zinc-50/50'
      }`}
    >
      {/* Fila principal del producto */}
      <div className="flex flex-col gap-3 px-4 py-4 sm:px-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Columna izquierda: expandir variantes + miniatura + identidad */}
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Button
              label={
                isVariantsExpanded
                  ? 'Ocultar variantes'
                  : 'Desplegar variantes'
              }
              variant="ghost"
              size="sm"
              icon={
                isVariantsExpanded ? (
                  <ChevronDown className="h-4 w-4" />
                ) : (
                  <ChevronRight className="h-4 w-4" />
                )
              }
              isIconOnly
              onClick={() => onToggleVariants(product.id)}
            />

            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-zinc-200 bg-zinc-100">
              {primaryImage ? (
                <img
                  src={primaryImage.url}
                  alt={product.name}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              ) : (
                <ImageIcon className="h-4 w-4 text-zinc-400" />
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="truncate text-sm font-semibold text-zinc-950">
                  {product.name}
                </p>
                <StatusTag
                  label={product.isActive ? 'Activo' : 'Inactivo'}
                  tone={product.isActive ? 'solid' : 'subtle'}
                  showIndicator
                />
                {enableCategories ? (
                  <StatusTag
                    label={product.category?.name ?? 'Sin categoría'}
                    tone={product.category ? 'neutral' : 'subtle'}
                  />
                ) : null}
                {product.pricing.hasActiveDiscount ? (
                  <StatusTag
                    label={
                      isPartialDiscount
                        ? `-${product.pricing.discountPercent}% (${discountedVariantsCount}/${product.variants.length} var.)`
                        : `-${product.pricing.discountPercent}%`
                    }
                    tone="emphasis"
                  />
                ) : null}
              </div>
              <p className="truncate font-mono text-xs text-zinc-500">
                /{product.slug}
              </p>
            </div>
          </div>

          {/* Columna derecha: métricas de precio e inventario */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pl-10 lg:shrink-0 lg:pl-0">
            <div className="min-w-[115px]">
              <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">
                {hasVariantPriceOverrides ? 'Precio desde' : 'Precio'}
              </p>
              {product.pricing.hasActiveDiscount && !hasVariantPriceOverrides ? (
                <div className="flex items-baseline gap-1.5">
                  <span className="text-sm font-bold text-zinc-950">
                    {formatCOP(product.pricing.effectivePrice)}
                  </span>
                  <span className="text-xs text-zinc-400 line-through">
                    {formatCOP(product.basePrice)}
                  </span>
                </div>
              ) : (
                <p className="text-sm font-bold text-zinc-950">
                  {formatCOP(minEffectivePrice)}
                </p>
              )}
            </div>

            <div className="min-w-[110px]">
              <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">
                {trackInventory ? 'Inventario' : 'Disponibilidad'}
              </p>
              <div className="mt-0.5 flex items-center gap-1.5">
                {trackInventory ? (
                  <StatusTag
                    label={`${productStock} uds.`}
                    tone={stockBadgeTone}
                    showIndicator
                  />
                ) : (
                  <StatusTag
                    label={product.isActive ? 'Disponible' : 'Oculto'}
                    tone={product.isActive ? 'neutral' : 'subtle'}
                    showIndicator
                  />
                )}
                <span className="text-xs text-zinc-500">
                  · {product.variants.length} var.
                </span>
              </div>
            </div>

            <div className="flex items-center">
              <Switch
                label="Oferta"
                size="sm"
                value={product.isOnSale}
                isLoading={isBusy}
                isDisabled={!canQuickToggleSale && !product.isOnSale}
                disabledMessage="Configura primero un porcentaje o precio promocional en Oferta"
                onChange={(checked) => onQuickToggleSale(product, checked)}
              />
            </div>
          </div>
        </div>

        {/* Barra de acciones */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-2.5 pl-0 sm:pl-10">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              label={`Variantes (${product.variants.length})`}
              variant={isVariantsExpanded ? 'primary' : 'secondary'}
              size="sm"
              icon={<Boxes className="h-3.5 w-3.5" />}
              onClick={() => onToggleVariants(product.id)}
            />
            <Button
              label={`Fotos (${product.images.length})`}
              variant="secondary"
              size="sm"
              icon={<ImagePlus className="h-3.5 w-3.5" />}
              onClick={() => onOpenImages(product.id)}
            />
            <Button
              label="Oferta"
              variant="secondary"
              size="sm"
              icon={<Percent className="h-3.5 w-3.5" />}
              onClick={() => onOpenDiscount(product.id)}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              label="Editar"
              variant="ghost"
              size="sm"
              icon={<Pencil className="h-3.5 w-3.5" />}
              onClick={() => onEdit(product)}
            />
            <Button
              label={product.isActive ? 'Desactivar' : 'Activar'}
              variant={product.isActive ? 'secondary' : 'primary'}
              size="sm"
              isLoading={isBusy}
              onClick={() => onToggleStatus(product)}
            />
            <Button
              label="Eliminar producto"
              variant="destructive"
              size="sm"
              icon={<Trash2 className="h-3.5 w-3.5" />}
              isIconOnly
              tooltip={
                linkedToOrders
                  ? 'No puedes eliminar productos con pedidos asociados. Desactívalo en su lugar.'
                  : 'Eliminar producto'
              }
              isDisabled={isBusy}
              onClick={() => onRequestDelete(product)}
            />
          </div>
        </div>
      </div>

      {/* Bandeja desplegable inline de variantes */}
      {expandedContent ? (
        <div className="border-t border-zinc-200 bg-zinc-50 px-4 py-4 sm:px-6">
          {expandedContent}
        </div>
      ) : null}
    </div>
  );
}

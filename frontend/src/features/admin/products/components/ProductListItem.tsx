import { Badge, Button, Switch } from '@astryxdesign/core';
import {
  Boxes,
  Image as ImageIcon,
  ImagePlus,
  Pencil,
  Percent,
  Trash2,
} from 'lucide-react';
import {
  getActiveProductStock,
  hasConfiguredDiscount,
  hasProductOrders,
  type AdminProductItem,
} from '@/features/admin/products/dto/adminProducts.dto';
import { formatCOP } from '@/shared/utils/currency';

export type AdminProductPanelMode = 'variants' | 'discount' | 'images';

interface ProductListItemProps {
  product: AdminProductItem;
  isBusy: boolean;
  activePanelMode: AdminProductPanelMode | null;
  onTogglePanel: (productId: string, mode: AdminProductPanelMode) => void;
  onQuickToggleSale: (product: AdminProductItem, nextIsOnSale: boolean) => void;
  onEdit: (product: AdminProductItem) => void;
  onToggleStatus: (product: AdminProductItem) => void;
  onDelete: (product: AdminProductItem) => void;
}

/**
 * Fila de producto en el listado administrativo con miniatura R2,
 * precio/oferta en COP, interruptor 1-clic `isOnSale` y acciones rápidas.
 */
export function ProductListItem({
  product,
  isBusy,
  activePanelMode,
  onTogglePanel,
  onQuickToggleSale,
  onEdit,
  onToggleStatus,
  onDelete,
}: ProductListItemProps) {
  const isVariantsOpen = activePanelMode === 'variants';
  const isDiscountOpen = activePanelMode === 'discount';
  const isImagesOpen = activePanelMode === 'images';
  const productStock = getActiveProductStock(product);
  const linkedToOrders = hasProductOrders(product);
  const canQuickToggleSale = hasConfiguredDiscount(product);
  const primaryImage =
    product.images.find((img) => img.isPrimary) ?? product.images[0] ?? null;

  return (
    <div className="flex flex-col gap-3 py-4 first:pt-1 last:pb-1">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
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

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="truncate text-sm font-semibold text-zinc-950">
                {product.name}
              </p>
              <Badge
                label={product.isActive ? 'Activo' : 'Inactivo'}
                variant={product.isActive ? 'success' : 'error'}
              />
              <Badge label={product.category.name} variant="neutral" />
              {product.pricing.hasActiveDiscount ? (
                <Badge
                  label={`-${product.pricing.discountPercent}%`}
                  variant="info"
                />
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-600">
              {product.pricing.hasActiveDiscount ? (
                <span className="flex items-center gap-1.5">
                  <span className="text-zinc-400 line-through">
                    {formatCOP(product.basePrice)}
                  </span>
                  <span className="font-semibold text-zinc-950">
                    {formatCOP(product.pricing.effectivePrice)}
                  </span>
                </span>
              ) : (
                <span className="font-semibold text-zinc-950">
                  {formatCOP(product.basePrice)}
                </span>
              )}
              <span className="font-mono text-zinc-500">/{product.slug}</span>
              <span>
                {product.variants.length} variante
                {product.variants.length === 1 ? '' : 's'}
              </span>
              <span>
                {product.images.length} foto
                {product.images.length === 1 ? '' : 's'}
              </span>
              <span
                className={
                  productStock === 0
                    ? 'font-medium text-red-600'
                    : 'text-zinc-600'
                }
              >
                {productStock} uds. activas
              </span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Switch
            label="Oferta"
            size="sm"
            value={product.isOnSale}
            isLoading={isBusy}
            isDisabled={!canQuickToggleSale && !product.isOnSale}
            disabledMessage="Configura primero un porcentaje o precio promocional en Oferta"
            onChange={(checked) => onQuickToggleSale(product, checked)}
          />
          <Button
            label={isImagesOpen ? 'Cerrar fotos' : 'Fotos'}
            variant={isImagesOpen ? 'primary' : 'secondary'}
            size="sm"
            icon={<ImagePlus className="h-3.5 w-3.5" />}
            onClick={() => onTogglePanel(product.id, 'images')}
          />
          <Button
            label={isDiscountOpen ? 'Cerrar oferta' : 'Oferta'}
            variant={isDiscountOpen ? 'primary' : 'secondary'}
            size="sm"
            icon={<Percent className="h-3.5 w-3.5" />}
            onClick={() => onTogglePanel(product.id, 'discount')}
          />
          <Button
            label={isVariantsOpen ? 'Cerrar variantes' : 'Variantes'}
            variant={isVariantsOpen ? 'primary' : 'secondary'}
            size="sm"
            icon={<Boxes className="h-3.5 w-3.5" />}
            onClick={() => onTogglePanel(product.id, 'variants')}
          />
          <Button
            label="Editar producto"
            variant="ghost"
            size="sm"
            icon={<Pencil className="h-3.5 w-3.5" />}
            isIconOnly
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
            onClick={() => onDelete(product)}
          />
        </div>
      </div>
    </div>
  );
}

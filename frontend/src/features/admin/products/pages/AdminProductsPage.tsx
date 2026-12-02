import { Badge, Card, Selector, TextInput } from '@astryxdesign/core';
import { Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { adminCategoriesApi } from '@/features/admin/categories/api/adminCategories.api';
import type { AdminCategoryItem } from '@/features/admin/categories/dto/adminCategories.dto';
import { adminProductsApi } from '@/features/admin/products/api/adminProducts.api';
import { ProductDiscountPanel } from '@/features/admin/products/components/ProductDiscountPanel';
import { ProductFormCard } from '@/features/admin/products/components/ProductFormCard';
import { ProductImagesPanel } from '@/features/admin/products/components/ProductImagesPanel';
import {
  ProductListItem,
  type AdminProductPanelMode,
} from '@/features/admin/products/components/ProductListItem';
import { ProductVariantsPanel } from '@/features/admin/products/components/ProductVariantsPanel';
import {
  getActiveProductStock,
  hasProductOrders,
  type AdminProductImage,
  type AdminProductItem,
  type AdminProductVariant,
  type ProductFormValues,
  type UpdateProductDiscountPayload,
  type VariantFormValues,
} from '@/features/admin/products/dto/adminProducts.dto';
import { extractApiErrorMessage } from '@/features/auth/api/auth.api';
import { AlertBanner } from '@/shared/components/ui/AlertBanner';
import { formatCOP } from '@/shared/utils/currency';

const ALL_CATEGORIES = '__ALL__';

/**
 * CRUD administrativo de productos, variantes, descuentos e imágenes R2 (HU-07..HU-09).
 */
export function AdminProductsPage() {
  const [products, setProducts] = useState<AdminProductItem[]>([]);
  const [categories, setCategories] = useState<AdminCategoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    variant: 'error' | 'success';
    text: string;
  } | null>(null);

  // Filtros locales rápidos
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState(ALL_CATEGORIES);

  // Estado de edición y panel contextual activo (variantes, oferta o imágenes)
  const [editingProduct, setEditingProduct] = useState<AdminProductItem | null>(
    null,
  );
  const [activePanel, setActivePanel] = useState<{
    productId: string;
    mode: AdminProductPanelMode;
  } | null>(null);
  const [isSavingProduct, setIsSavingProduct] = useState(false);
  const [isSavingDiscount, setIsSavingDiscount] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [busyProductId, setBusyProductId] = useState<string | null>(null);
  const [isSavingVariant, setIsSavingVariant] = useState(false);
  const [busyVariantId, setBusyVariantId] = useState<string | null>(null);
  const [busyImageId, setBusyImageId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([adminProductsApi.list(), adminCategoriesApi.list()])
      .then(([productList, categoryList]) => {
        if (!active) return;
        setProducts(productList);
        setCategories(categoryList);
      })
      .catch((error) => {
        if (active) setLoadError(extractApiErrorMessage(error));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const panelProduct = useMemo(
    () =>
      activePanel
        ? (products.find((p) => p.id === activePanel.productId) ?? null)
        : null,
    [products, activePanel],
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((product) => {
      if (
        categoryFilter !== ALL_CATEGORIES &&
        product.categoryId !== categoryFilter
      ) {
        return false;
      }
      if (!q) return true;
      const matchesProduct =
        product.name.toLowerCase().includes(q) ||
        product.slug.toLowerCase().includes(q);
      const matchesVariant = product.variants.some(
        (v) =>
          v.sku.toLowerCase().includes(q) || v.label.toLowerCase().includes(q),
      );
      return matchesProduct || matchesVariant;
    });
  }, [products, searchQuery, categoryFilter]);

  const categoryFilterOptions = useMemo(
    () => [
      { value: ALL_CATEGORIES, label: 'Todas las categorías' },
      ...categories.map((c) => ({ value: c.id, label: c.name })),
    ],
    [categories],
  );

  function replaceProduct(updated: AdminProductItem) {
    setProducts((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item)),
    );
  }

  function togglePanel(productId: string, mode: AdminProductPanelMode) {
    setActivePanel((prev) =>
      prev?.productId === productId && prev.mode === mode
        ? null
        : { productId, mode },
    );
  }

  async function handleSaveProduct(
    values: ProductFormValues,
    editingId: string | null,
  ): Promise<boolean> {
    setFeedback(null);
    setIsSavingProduct(true);
    try {
      if (editingId) {
        const updated = await adminProductsApi.update(editingId, values);
        replaceProduct(updated);
        setEditingProduct(null);
        setFeedback({
          variant: 'success',
          text: `Producto "${updated.name}" actualizado (${formatCOP(updated.basePrice)}).`,
        });
      } else {
        const created = await adminProductsApi.create(values);
        setProducts((prev) => [created, ...prev]);
        setActivePanel({ productId: created.id, mode: 'variants' });
        setFeedback({
          variant: 'success',
          text: `Producto "${created.name}" creado. Ahora puedes agregar sus variantes y stock.`,
        });
      }
      return true;
    } catch (error) {
      setFeedback({ variant: 'error', text: extractApiErrorMessage(error) });
      return false;
    } finally {
      setIsSavingProduct(false);
    }
  }

  async function handleToggleProductStatus(product: AdminProductItem) {
    setFeedback(null);
    setBusyProductId(product.id);
    try {
      const updated = await adminProductsApi.updateStatus(
        product.id,
        !product.isActive,
      );
      replaceProduct(updated);
      setFeedback({
        variant: 'success',
        text: updated.isActive
          ? `Producto "${updated.name}" activado en catálogo.`
          : `Producto "${updated.name}" ocultado del catálogo.`,
      });
    } catch (error) {
      setFeedback({ variant: 'error', text: extractApiErrorMessage(error) });
    } finally {
      setBusyProductId(null);
    }
  }

  async function handleDeleteProduct(product: AdminProductItem) {
    setFeedback(null);

    if (hasProductOrders(product)) {
      setFeedback({
        variant: 'error',
        text: `No puedes eliminar "${product.name}" porque tiene pedidos asociados. Desactívalo en su lugar.`,
      });
      return;
    }

    setBusyProductId(product.id);
    try {
      const res = await adminProductsApi.remove(product.id);
      setProducts((prev) => prev.filter((item) => item.id !== product.id));
      if (editingProduct?.id === product.id) setEditingProduct(null);
      if (activePanel?.productId === product.id) setActivePanel(null);
      setFeedback({ variant: 'success', text: res.message });
    } catch (error) {
      setFeedback({ variant: 'error', text: extractApiErrorMessage(error) });
    } finally {
      setBusyProductId(null);
    }
  }

  async function handleSaveDiscount(
    productId: string,
    payload: UpdateProductDiscountPayload,
  ): Promise<boolean> {
    setFeedback(null);
    setIsSavingDiscount(true);
    try {
      const updated = await adminProductsApi.updateDiscount(productId, payload);
      replaceProduct(updated);
      const summary = updated.pricing.hasActiveDiscount
        ? `Oferta activa en "${updated.name}": ${formatCOP(updated.pricing.effectivePrice)} (-${updated.pricing.discountPercent}%).`
        : `Oferta desactivada para "${updated.name}". Precio vigente: ${formatCOP(updated.basePrice)}.`;
      setFeedback({ variant: 'success', text: summary });
      return true;
    } catch (error) {
      setFeedback({ variant: 'error', text: extractApiErrorMessage(error) });
      return false;
    } finally {
      setIsSavingDiscount(false);
    }
  }

  async function handleQuickToggleSale(
    product: AdminProductItem,
    nextIsOnSale: boolean,
  ) {
    setFeedback(null);
    setBusyProductId(product.id);
    try {
      const updated = await adminProductsApi.updateDiscount(product.id, {
        isOnSale: nextIsOnSale,
      });
      replaceProduct(updated);
      setFeedback({
        variant: 'success',
        text: updated.pricing.hasActiveDiscount
          ? `Oferta activada en "${updated.name}" (${formatCOP(updated.pricing.effectivePrice)}).`
          : `Oferta pausada en "${updated.name}".`,
      });
    } catch (error) {
      setFeedback({ variant: 'error', text: extractApiErrorMessage(error) });
    } finally {
      setBusyProductId(null);
    }
  }

  function replaceVariantInProduct(
    productId: string,
    nextVariant: AdminProductVariant,
    isNew: boolean,
  ) {
    setProducts((prev) =>
      prev.map((product) => {
        if (product.id !== productId) return product;
        const variants = isNew
          ? [...product.variants, nextVariant]
          : product.variants.map((v) =>
              v.id === nextVariant.id ? nextVariant : v,
            );
        return {
          ...product,
          variants,
          _count: { ...product._count, variants: variants.length },
        };
      }),
    );
  }

  async function handleSaveVariant(
    productId: string,
    values: VariantFormValues,
    editingVariantId: string | null,
  ): Promise<boolean> {
    setFeedback(null);
    setIsSavingVariant(true);
    try {
      if (editingVariantId) {
        const updated = await adminProductsApi.updateVariant(
          productId,
          editingVariantId,
          values,
        );
        replaceVariantInProduct(productId, updated, false);
        setFeedback({
          variant: 'success',
          text: `Variante "${updated.sku}" actualizada (${updated.stock} uds.).`,
        });
      } else {
        const created = await adminProductsApi.addVariant(productId, values);
        replaceVariantInProduct(productId, created, true);
        setFeedback({
          variant: 'success',
          text: `Variante "${created.sku}" agregada (${created.stock} uds.).`,
        });
      }
      return true;
    } catch (error) {
      setFeedback({ variant: 'error', text: extractApiErrorMessage(error) });
      return false;
    } finally {
      setIsSavingVariant(false);
    }
  }

  async function handleUpdateStock(
    productId: string,
    variantId: string,
    nextStock: number,
  ) {
    setFeedback(null);
    setBusyVariantId(variantId);
    try {
      const updated = await adminProductsApi.updateVariantStock(
        productId,
        variantId,
        nextStock,
      );
      replaceVariantInProduct(productId, updated, false);
      setFeedback({
        variant: 'success',
        text: `Inventario de ${updated.sku} actualizado a ${updated.stock} uds.`,
      });
    } catch (error) {
      setFeedback({ variant: 'error', text: extractApiErrorMessage(error) });
    } finally {
      setBusyVariantId(null);
    }
  }

  async function handleToggleVariantStatus(
    productId: string,
    variant: AdminProductVariant,
  ) {
    setFeedback(null);
    setBusyVariantId(variant.id);
    try {
      const updated = await adminProductsApi.updateVariantStatus(
        productId,
        variant.id,
        !variant.isActive,
      );
      replaceVariantInProduct(productId, updated, false);
      setFeedback({
        variant: 'success',
        text: updated.isActive
          ? `Variante ${updated.sku} activada.`
          : `Variante ${updated.sku} desactivada.`,
      });
    } catch (error) {
      setFeedback({ variant: 'error', text: extractApiErrorMessage(error) });
    } finally {
      setBusyVariantId(null);
    }
  }

  async function handleDeleteVariant(
    productId: string,
    variant: AdminProductVariant,
  ) {
    setFeedback(null);
    setBusyVariantId(variant.id);
    try {
      const res = await adminProductsApi.removeVariant(productId, variant.id);
      setProducts((prev) =>
        prev.map((product) => {
          if (product.id !== productId) return product;
          const variants = product.variants.filter((v) => v.id !== variant.id);
          return {
            ...product,
            variants,
            _count: { ...product._count, variants: variants.length },
          };
        }),
      );
      setFeedback({ variant: 'success', text: res.message });
    } catch (error) {
      setFeedback({ variant: 'error', text: extractApiErrorMessage(error) });
    } finally {
      setBusyVariantId(null);
    }
  }

  function replaceImagesInProduct(
    productId: string,
    images: AdminProductImage[],
  ) {
    setProducts((prev) =>
      prev.map((product) =>
        product.id === productId
          ? {
              ...product,
              images,
              _count: { ...product._count, images: images.length },
            }
          : product,
      ),
    );
  }

  async function handleUploadImage(
    productId: string,
    file: File,
  ): Promise<boolean> {
    setFeedback(null);
    setIsUploadingImage(true);
    try {
      const result = await adminProductsApi.uploadImage(productId, file);
      replaceImagesInProduct(productId, result.images);
      setFeedback({
        variant: 'success',
        text: 'Imagen subida correctamente a Cloudflare R2.',
      });
      return true;
    } catch (error) {
      setFeedback({ variant: 'error', text: extractApiErrorMessage(error) });
      return false;
    } finally {
      setIsUploadingImage(false);
    }
  }

  async function handleSetPrimaryImage(productId: string, imageId: string) {
    setFeedback(null);
    setBusyImageId(imageId);
    try {
      const images = await adminProductsApi.setPrimaryImage(productId, imageId);
      replaceImagesInProduct(productId, images);
      setFeedback({
        variant: 'success',
        text: 'Imagen principal actualizada.',
      });
    } catch (error) {
      setFeedback({ variant: 'error', text: extractApiErrorMessage(error) });
    } finally {
      setBusyImageId(null);
    }
  }

  async function handleDeleteImage(
    productId: string,
    image: AdminProductImage,
  ) {
    setFeedback(null);
    setBusyImageId(image.id);
    try {
      const res = await adminProductsApi.removeImage(productId, image.id);
      replaceImagesInProduct(productId, res.images);
      setFeedback({ variant: 'success', text: res.message });
    } catch (error) {
      setFeedback({ variant: 'error', text: extractApiErrorMessage(error) });
    } finally {
      setBusyImageId(null);
    }
  }

  const activeProductsCount = products.filter((p) => p.isActive).length;
  const onSaleProductsCount = products.filter(
    (p) => p.pricing.hasActiveDiscount,
  ).length;
  const totalStockUnits = products.reduce(
    (sum, product) => sum + getActiveProductStock(product),
    0,
  );

  return (
    <div className="space-y-8">
      {/* Encabezado y métricas rápidas */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-950">
            Productos e Inventario
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            Administra el catálogo en COP, configura variantes por color/talla/SKU, descuentos, fotos R2 y stock.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            label={`${activeProductsCount} activo${activeProductsCount === 1 ? '' : 's'}`}
            variant="neutral"
          />
          <Badge
            label={`${onSaleProductsCount} en oferta`}
            variant={onSaleProductsCount > 0 ? 'info' : 'neutral'}
          />
          <Badge label={`${totalStockUnits} uds. en stock`} variant="success" />
        </div>
      </div>

      {feedback ? (
        <AlertBanner variant={feedback.variant} message={feedback.text} />
      ) : null}

      {/* Panel contextual del producto seleccionado */}
      {panelProduct && activePanel?.mode === 'variants' ? (
        <ProductVariantsPanel
          key={`variants-${panelProduct.id}`}
          product={panelProduct}
          busyVariantId={busyVariantId}
          isSavingVariant={isSavingVariant}
          onSaveVariant={handleSaveVariant}
          onUpdateStock={handleUpdateStock}
          onToggleVariantStatus={handleToggleVariantStatus}
          onDeleteVariant={handleDeleteVariant}
          onClose={() => setActivePanel(null)}
        />
      ) : null}

      {panelProduct && activePanel?.mode === 'discount' ? (
        <ProductDiscountPanel
          key={`discount-${panelProduct.id}-${panelProduct.basePrice}`}
          product={panelProduct}
          isSaving={isSavingDiscount}
          onSaveDiscount={handleSaveDiscount}
          onClose={() => setActivePanel(null)}
        />
      ) : null}

      {panelProduct && activePanel?.mode === 'images' ? (
        <ProductImagesPanel
          key={`images-${panelProduct.id}`}
          product={panelProduct}
          isUploading={isUploadingImage}
          busyImageId={busyImageId}
          onUploadImage={handleUploadImage}
          onSetPrimaryImage={handleSetPrimaryImage}
          onDeleteImage={handleDeleteImage}
          onClose={() => setActivePanel(null)}
        />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Formulario crear / editar producto */}
        <div className="lg:col-span-5">
          <ProductFormCard
            key={editingProduct?.id ?? `new-${categories.length}`}
            categories={categories}
            editingProduct={editingProduct}
            isSaving={isSavingProduct}
            onSubmit={handleSaveProduct}
            onCancelEdit={() => setEditingProduct(null)}
          />
        </div>

        {/* Listado y filtros de productos */}
        <div className="lg:col-span-7">
          <Card elevation="low" padding={5} width="100%">
            <div className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <TextInput
                    label="Buscar por nombre, slug o SKU"
                    size="md"
                    width="100%"
                    startIcon={<Search className="h-4 w-4 text-zinc-400" />}
                    value={searchQuery}
                    onChange={setSearchQuery}
                    placeholder="Ej. Camiseta o CAM-NEG-M"
                  />
                </div>
                <div className="w-full sm:w-52">
                  <Selector
                    label="Categoría"
                    size="md"
                    width="100%"
                    options={categoryFilterOptions}
                    value={categoryFilter}
                    onChange={(val) => setCategoryFilter(val)}
                  />
                </div>
              </div>

              {loadError ? (
                <AlertBanner variant="error" message={loadError} />
              ) : null}

              {isLoading ? (
                <p className="py-8 text-center text-sm text-zinc-500">
                  Cargando productos...
                </p>
              ) : filteredProducts.length === 0 ? (
                <p className="py-8 text-center text-sm text-zinc-500">
                  No se encontraron productos con los filtros actuales.
                </p>
              ) : (
                <div className="divide-y divide-zinc-200">
                  {filteredProducts.map((product) => (
                    <ProductListItem
                      key={product.id}
                      product={product}
                      isBusy={busyProductId === product.id}
                      activePanelMode={
                        activePanel?.productId === product.id
                          ? activePanel.mode
                          : null
                      }
                      onTogglePanel={togglePanel}
                      onQuickToggleSale={handleQuickToggleSale}
                      onEdit={(selected) => {
                        setEditingProduct(selected);
                        setFeedback(null);
                      }}
                      onToggleStatus={handleToggleProductStatus}
                      onDelete={handleDeleteProduct}
                    />
                  ))}
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

import {
  Button,
  Card,
  Dialog,
  Divider,
  Pagination,
  Selector,
  TextInput,
} from '@astryxdesign/core';
import { Plus, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { adminCategoriesApi } from '@/features/admin/categories/api/adminCategories.api';
import type { AdminCategoryItem } from '@/features/admin/categories/dto/adminCategories.dto';
import { adminProductsApi } from '@/features/admin/products/api/adminProducts.api';
import { useStoreSettingsStore } from '@/features/admin/settings/store/storeSettings.store';
import { ProductDiscountPanel } from '@/features/admin/products/components/ProductDiscountPanel';
import { ProductFormCard } from '@/features/admin/products/components/ProductFormCard';
import { ProductImagesPanel } from '@/features/admin/products/components/ProductImagesPanel';
import { ProductListItem } from '@/features/admin/products/components/ProductListItem';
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
import { StatusTag } from '@/shared/components/ui/StatusTag';
import { formatCancelledCheckoutsNotice } from '@/shared/utils/adminFeedback';
import { formatCOP } from '@/shared/utils/currency';
import { getVariantAttributeMap } from '@/shared/utils/variantAttributes';

const ALL_CATEGORIES = '__ALL__';
const STATUS_FILTER_OPTIONS = [
  { value: 'all', label: 'Todos los estados' },
  { value: 'active', label: 'Solo activos' },
  { value: 'inactive', label: 'Solo inactivos' },
  { value: 'onSale', label: 'En oferta' },
  { value: 'outOfStock', label: 'Sin stock (0 uds.)' },
];

type ActiveModal =
  | { type: 'form'; product: AdminProductItem | null }
  | { type: 'images'; productId: string }
  | { type: 'discount'; productId: string }
  | { type: 'delete'; product: AdminProductItem }
  | null;

/**
 * CRUD administrativo de productos en formato de filas a ancho completo,
 * con buscador, filtros, desprendible inline de variantes, modales emergentes
 * (crear/editar, fotos, oferta y confirmación de borrado) y paginación Astryx.
 */
export function AdminProductsPage() {
  const trackInventory = useStoreSettingsStore((state) => state.trackInventory);
  const enableCategories = useStoreSettingsStore(
    (state) => state.enableCategories,
  );
  const loadStoreSettings = useStoreSettingsStore((state) => state.load);

  const [products, setProducts] = useState<AdminProductItem[]>([]);
  const [categories, setCategories] = useState<AdminCategoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    variant: 'error' | 'success';
    text: string;
  } | null>(null);

  // Filtros y paginación
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState(ALL_CATEGORIES);
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Desprendible inline de variantes + modales emergentes
  const [expandedVariantsProductId, setExpandedVariantsProductId] = useState<
    string | null
  >(null);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);

  const [isSavingProduct, setIsSavingProduct] = useState(false);
  const [isSavingDiscount, setIsSavingDiscount] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [busyProductId, setBusyProductId] = useState<string | null>(null);
  const [isSavingVariant, setIsSavingVariant] = useState(false);
  const [busyVariantId, setBusyVariantId] = useState<string | null>(null);
  const [busyImageId, setBusyImageId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      adminProductsApi.list(),
      adminCategoriesApi.list(),
      loadStoreSettings(),
    ])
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
  }, [loadStoreSettings]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((product) => {
      if (
        enableCategories &&
        categoryFilter !== ALL_CATEGORIES &&
        product.categoryId !== categoryFilter
      ) {
        return false;
      }

      if (statusFilter === 'active' && !product.isActive) return false;
      if (statusFilter === 'inactive' && product.isActive) return false;
      if (statusFilter === 'onSale' && !product.pricing.hasActiveDiscount) {
        return false;
      }
      if (
        statusFilter === 'outOfStock' &&
        getActiveProductStock(product) > 0
      ) {
        return false;
      }

      if (!q) return true;
      const matchesProduct =
        product.name.toLowerCase().includes(q) ||
        product.slug.toLowerCase().includes(q);
      const matchesVariant = product.variants.some(
        (v) =>
          v.sku.toLowerCase().includes(q) ||
          v.label.toLowerCase().includes(q) ||
          Object.values(getVariantAttributeMap(v)).some((val) =>
            val.toLowerCase().includes(q),
          ),
      );
      return matchesProduct || matchesVariant;
    });
  }, [products, searchQuery, categoryFilter, statusFilter, enableCategories]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const paginatedProducts = filteredProducts.slice(
    startIndex,
    startIndex + pageSize,
  );

  const categoryFilterOptions = useMemo(
    () => [
      { value: ALL_CATEGORIES, label: 'Todas las categorías' },
      ...categories.map((c) => ({ value: c.id, label: c.name })),
    ],
    [categories],
  );

  const modalImagesProduct = useMemo(
    () =>
      activeModal?.type === 'images'
        ? (products.find((p) => p.id === activeModal.productId) ?? null)
        : null,
    [products, activeModal],
  );

  const modalDiscountProduct = useMemo(
    () =>
      activeModal?.type === 'discount'
        ? (products.find((p) => p.id === activeModal.productId) ?? null)
        : null,
    [products, activeModal],
  );

  function replaceProduct(updated: AdminProductItem) {
    setProducts((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item)),
    );
  }

  function handleToggleVariants(productId: string) {
    setExpandedVariantsProductId((prev) =>
      prev === productId ? null : productId,
    );
  }

  function openCreateDialog() {
    setFeedback(null);
    setActiveModal({ type: 'form', product: null });
  }

  function openEditDialog(product: AdminProductItem) {
    setFeedback(null);
    setActiveModal({ type: 'form', product });
  }

  function requestDeleteProduct(product: AdminProductItem) {
    setFeedback(null);
    if (hasProductOrders(product)) {
      setFeedback({
        variant: 'error',
        text: `No puedes eliminar "${product.name}" porque tiene pedidos asociados. Desactívalo en su lugar.`,
      });
      return;
    }
    setActiveModal({ type: 'delete', product });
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
        setActiveModal(null);
        setFeedback({
          variant: 'success',
          text: `Producto "${updated.name}" actualizado (${formatCOP(updated.basePrice)}).`,
        });
      } else {
        const created = await adminProductsApi.create(values);
        setProducts((prev) => [created, ...prev]);
        setPage(1);
        setActiveModal(null);
        setExpandedVariantsProductId(created.id);
        setFeedback({
          variant: 'success',
          text: `Producto "${created.name}" creado. Agrega sus variantes y stock debajo.`,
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
      const cancelledSuffix = updated.isActive
        ? ''
        : formatCancelledCheckoutsNotice(updated.cancelledPendingCheckouts);
      setFeedback({
        variant: 'success',
        text: updated.isActive
          ? `Producto "${updated.name}" activado en catálogo.`
          : `Producto "${updated.name}" ocultado del catálogo.${cancelledSuffix}`,
      });
    } catch (error) {
      setFeedback({ variant: 'error', text: extractApiErrorMessage(error) });
    } finally {
      setBusyProductId(null);
    }
  }

  async function handleConfirmDeleteProduct(product: AdminProductItem) {
    setFeedback(null);
    setBusyProductId(product.id);
    try {
      const res = await adminProductsApi.remove(product.id);
      setProducts((prev) => prev.filter((item) => item.id !== product.id));
      if (expandedVariantsProductId === product.id) {
        setExpandedVariantsProductId(null);
      }
      setActiveModal(null);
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
      setActiveModal(null);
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
      const cancelledSuffix = updated.isActive
        ? ''
        : formatCancelledCheckoutsNotice(updated.cancelledPendingCheckouts);
      setFeedback({
        variant: 'success',
        text: updated.isActive
          ? `Variante ${updated.sku} activada.`
          : `Variante ${updated.sku} desactivada.${cancelledSuffix}`,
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
    color?: string | null,
  ): Promise<boolean> {
    setFeedback(null);
    setIsUploadingImage(true);
    try {
      const result = await adminProductsApi.uploadImage(productId, file, color);
      replaceImagesInProduct(productId, result.images);
      setFeedback({
        variant: 'success',
        text: 'Imagen optimizada a WebP y subida a Cloudflare R2.',
      });
      return true;
    } catch (error) {
      setFeedback({ variant: 'error', text: extractApiErrorMessage(error) });
      return false;
    } finally {
      setIsUploadingImage(false);
    }
  }

  async function handleUpdateImageColor(
    productId: string,
    imageId: string,
    color: string | null,
  ) {
    setFeedback(null);
    setBusyImageId(imageId);
    try {
      const images = await adminProductsApi.updateImageColor(
        productId,
        imageId,
        color,
      );
      replaceImagesInProduct(productId, images);
      setFeedback({
        variant: 'success',
        text: color
          ? `Imagen asociada al color "${color}".`
          : 'Imagen configurada como foto general.',
      });
    } catch (error) {
      setFeedback({ variant: 'error', text: extractApiErrorMessage(error) });
    } finally {
      setBusyImageId(null);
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

  const rangeStart = filteredProducts.length === 0 ? 0 : startIndex + 1;
  const rangeEnd = Math.min(startIndex + pageSize, filteredProducts.length);

  return (
    <div className="space-y-6">
      {/* Encabezado + métricas + CTA principal */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-950">
            Productos e Inventario
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            Administra el catálogo en COP, despliega variantes por producto y gestiona fotos y ofertas en ventanas emergentes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <StatusTag
            label={`${activeProductsCount} activo${activeProductsCount === 1 ? '' : 's'}`}
            tone="neutral"
            showIndicator
          />
          <StatusTag
            label={`${onSaleProductsCount} en oferta`}
            tone={onSaleProductsCount > 0 ? 'solid' : 'subtle'}
          />
          {trackInventory ? (
            <StatusTag label={`${totalStockUnits} uds.`} tone="emphasis" />
          ) : (
            <StatusTag label="Sin control de stock" tone="subtle" />
          )}
          <Button
            label="Nuevo producto"
            variant="primary"
            size="md"
            icon={<Plus className="h-4 w-4" />}
            onClick={openCreateDialog}
          />
        </div>
      </div>

      {feedback ? (
        <AlertBanner variant={feedback.variant} message={feedback.text} />
      ) : null}

      {/* Barra de búsqueda y filtros */}
      <Card elevation="low" padding={4} width="100%">
        <div className="grid gap-3 md:grid-cols-12">
          <div className={enableCategories ? 'md:col-span-6' : 'md:col-span-8'}>
            <TextInput
              label="Buscar por nombre, slug, SKU o atributo"
              size="md"
              width="100%"
              startIcon={<Search className="h-4 w-4 text-zinc-400" />}
              value={searchQuery}
              onChange={(val) => {
                setSearchQuery(val);
                setPage(1);
              }}
              placeholder="Ej. Camiseta, 500 gr, CAM-NEG-M o Blanco"
            />
          </div>
          {enableCategories ? (
            <div className="md:col-span-3">
              <Selector
                label="Categoría"
                size="md"
                width="100%"
                options={categoryFilterOptions}
                value={categoryFilter}
                onChange={(val) => {
                  setCategoryFilter(val);
                  setPage(1);
                }}
              />
            </div>
          ) : null}
          <div className={enableCategories ? 'md:col-span-3' : 'md:col-span-4'}>
            <Selector
              label="Estado"
              size="md"
              width="100%"
              options={
                trackInventory
                  ? STATUS_FILTER_OPTIONS
                  : STATUS_FILTER_OPTIONS.filter((o) => o.value !== 'outOfStock')
              }
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val);
                setPage(1);
              }}
            />
          </div>
        </div>
      </Card>

      {/* Listado de productos en filas a ancho completo */}
      <Card elevation="low" padding={0} width="100%">
        {loadError ? (
          <div className="p-4">
            <AlertBanner variant="error" message={loadError} />
          </div>
        ) : null}

        {isLoading ? (
          <p className="py-12 text-center text-sm text-zinc-500">
            Cargando productos...
          </p>
        ) : paginatedProducts.length === 0 ? (
          <div className="space-y-3 py-12 text-center">
            <p className="text-sm text-zinc-500">
              {products.length === 0
                ? 'Aún no tienes productos creados en el catálogo.'
                : 'No se encontraron productos con los filtros aplicados.'}
            </p>
            {products.length === 0 ? (
              <Button
                label="Crear primer producto"
                variant="primary"
                size="md"
                icon={<Plus className="h-4 w-4" />}
                onClick={openCreateDialog}
              />
            ) : null}
          </div>
        ) : (
          <>
            <div className="divide-y divide-zinc-200">
              {paginatedProducts.map((product) => {
                const isExpanded = expandedVariantsProductId === product.id;
                return (
                  <ProductListItem
                    key={product.id}
                    product={product}
                    trackInventory={trackInventory}
                    enableCategories={enableCategories}
                    isBusy={busyProductId === product.id}
                    isVariantsExpanded={isExpanded}
                    onToggleVariants={handleToggleVariants}
                    onOpenImages={(productId) =>
                      setActiveModal({ type: 'images', productId })
                    }
                    onOpenDiscount={(productId) =>
                      setActiveModal({ type: 'discount', productId })
                    }
                    onQuickToggleSale={handleQuickToggleSale}
                    onEdit={openEditDialog}
                    onToggleStatus={handleToggleProductStatus}
                    onRequestDelete={requestDeleteProduct}
                    expandedContent={
                      isExpanded ? (
                        <ProductVariantsPanel
                          key={`variants-${product.id}`}
                          product={product}
                          trackInventory={trackInventory}
                          busyVariantId={busyVariantId}
                          isSavingVariant={isSavingVariant}
                          onSaveVariant={handleSaveVariant}
                          onUpdateStock={handleUpdateStock}
                          onToggleVariantStatus={handleToggleVariantStatus}
                          onDeleteVariant={handleDeleteVariant}
                          onClose={() => setExpandedVariantsProductId(null)}
                        />
                      ) : null
                    }
                  />
                );
              })}
            </div>

            {/* Pie con contador y paginación Meta Astryx */}
            <div className="flex flex-col items-center justify-between gap-3 border-t border-zinc-200 px-4 py-3 sm:flex-row sm:px-5">
              <p className="text-xs text-zinc-500">
                Mostrando {rangeStart}–{rangeEnd} de {filteredProducts.length}{' '}
                producto{filteredProducts.length === 1 ? '' : 's'}
              </p>

              <Pagination
                page={safePage}
                totalItems={filteredProducts.length}
                pageSize={pageSize}
                pageSizeOptions={[10, 20, 50]}
                onChange={(nextPage) => setPage(nextPage)}
                onPageSizeChange={(nextSize) => {
                  setPageSize(nextSize);
                  setPage(1);
                }}
                size="sm"
                label="Paginación de productos"
              />
            </div>
          </>
        )}
      </Card>

      {/* Modal 1: Crear / Editar producto */}
      <Dialog
        isOpen={activeModal?.type === 'form'}
        onOpenChange={(open) => {
          if (!open) setActiveModal(null);
        }}
        purpose="form"
        width={540}
        maxHeight="88dvh"
        padding={5}
      >
        {activeModal?.type === 'form' ? (
          <ProductFormCard
            key={activeModal.product?.id ?? `new-${categories.length}-${enableCategories}`}
            categories={categories}
            enableCategories={enableCategories}
            editingProduct={activeModal.product}
            isSaving={isSavingProduct}
            onSubmit={handleSaveProduct}
            onCancel={() => setActiveModal(null)}
          />
        ) : null}
      </Dialog>

      {/* Modal 2: Galería de fotos (Cloudflare R2) */}
      <Dialog
        isOpen={Boolean(modalImagesProduct)}
        onOpenChange={(open) => {
          if (!open) setActiveModal(null);
        }}
        purpose="info"
        width={780}
        maxHeight="88dvh"
        padding={5}
      >
        {modalImagesProduct ? (
          <ProductImagesPanel
            key={`images-${modalImagesProduct.id}`}
            product={modalImagesProduct}
            isUploading={isUploadingImage}
            busyImageId={busyImageId}
            onUploadImage={handleUploadImage}
            onUpdateImageColor={handleUpdateImageColor}
            onSetPrimaryImage={handleSetPrimaryImage}
            onDeleteImage={handleDeleteImage}
            onClose={() => setActiveModal(null)}
          />
        ) : null}
      </Dialog>

      {/* Modal 3: Configurar oferta / descuento */}
      <Dialog
        isOpen={Boolean(modalDiscountProduct)}
        onOpenChange={(open) => {
          if (!open) setActiveModal(null);
        }}
        purpose="form"
        width={520}
        maxHeight="88dvh"
        padding={5}
      >
        {modalDiscountProduct ? (
          <ProductDiscountPanel
            key={`discount-${modalDiscountProduct.id}-${modalDiscountProduct.basePrice}`}
            product={modalDiscountProduct}
            isSaving={isSavingDiscount}
            onSaveDiscount={handleSaveDiscount}
            onClose={() => setActiveModal(null)}
          />
        ) : null}
      </Dialog>

      {/* Modal 4: Confirmación de eliminación */}
      <Dialog
        isOpen={activeModal?.type === 'delete'}
        onOpenChange={(open) => {
          if (!open) setActiveModal(null);
        }}
        purpose="info"
        width={440}
        maxHeight="88dvh"
        padding={5}
      >
        {activeModal?.type === 'delete' ? (
          <div className="max-h-[calc(88dvh-2.5rem)] space-y-4 overflow-y-auto pr-1">
            <div>
              <p className="font-mono text-[10px] tracking-[0.18em] text-zinc-400 uppercase">
                Confirmación
              </p>
              <h2 className="mt-0.5 text-base font-semibold text-zinc-950">
                Eliminar producto
              </h2>
              <p className="text-xs text-zinc-500">
                Esta acción no se puede deshacer
              </p>
            </div>

            <Divider />

            <p className="text-sm text-zinc-700">
              ¿Seguro que deseas eliminar{' '}
              <span className="font-semibold text-zinc-950">
                {activeModal.product.name}
              </span>
              ? Se borrarán también sus variantes y sus fotos en Cloudflare R2.
            </p>

            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <Button
                label="Cancelar"
                variant="secondary"
                size="md"
                onClick={() => setActiveModal(null)}
              />
              <Button
                label="Eliminar definitivamente"
                variant="destructive"
                size="md"
                isLoading={busyProductId === activeModal.product.id}
                onClick={() => handleConfirmDeleteProduct(activeModal.product)}
              />
            </div>
          </div>
        ) : null}
      </Dialog>
    </div>
  );
}

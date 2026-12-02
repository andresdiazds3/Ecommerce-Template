import {
  Badge,
  Button,
  Card,
  Selector,
  Switch,
  TextInput,
} from '@astryxdesign/core';
import { Boxes, Pencil, Percent, Search, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { adminCategoriesApi } from '@/features/admin/categories/api/adminCategories.api';
import type { AdminCategoryItem } from '@/features/admin/categories/dto/adminCategories.dto';
import { adminProductsApi } from '@/features/admin/products/api/adminProducts.api';
import { ProductDiscountPanel } from '@/features/admin/products/components/ProductDiscountPanel';
import { ProductFormCard } from '@/features/admin/products/components/ProductFormCard';
import { ProductVariantsPanel } from '@/features/admin/products/components/ProductVariantsPanel';
import {
  getActiveProductStock,
  hasConfiguredDiscount,
  hasProductOrders,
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
 * CRUD administrativo de productos, variantes e inventario (HU-07 / RF-17).
 * Permite crear/editar productos en COP, administrar variantes con SKU único
 * y actualizar stock en tiempo real desde un panel unificado con Meta Astryx.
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

  // Estado de edición y panel contextual activo (variantes u oferta)
  const [editingProduct, setEditingProduct] = useState<AdminProductItem | null>(
    null,
  );
  const [activePanel, setActivePanel] = useState<{
    productId: string;
    mode: 'variants' | 'discount';
  } | null>(null);
  const [isSavingProduct, setIsSavingProduct] = useState(false);
  const [isSavingDiscount, setIsSavingDiscount] = useState(false);
  const [busyProductId, setBusyProductId] = useState<string | null>(null);
  const [isSavingVariant, setIsSavingVariant] = useState(false);
  const [busyVariantId, setBusyVariantId] = useState<string | null>(null);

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

  async function handleSaveProduct(
    values: ProductFormValues,
    editingId: string | null,
  ): Promise<boolean> {
    setFeedback(null);
    setIsSavingProduct(true);
    try {
      if (editingId) {
        const updated = await adminProductsApi.update(editingId, values);
        setProducts((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item)),
        );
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
      setProducts((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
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
      setProducts((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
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
      setProducts((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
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
            Administra el catálogo en COP, configura variantes por color/talla/SKU, descuentos y stock disponible.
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

      {/* Panel contextual: variantes o descuento del producto seleccionado */}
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
                  {filteredProducts.map((product) => {
                    const isBusy = busyProductId === product.id;
                    const isVariantsOpen =
                      activePanel?.productId === product.id &&
                      activePanel.mode === 'variants';
                    const isDiscountOpen =
                      activePanel?.productId === product.id &&
                      activePanel.mode === 'discount';
                    const productStock = getActiveProductStock(product);
                    const linkedToOrders = hasProductOrders(product);
                    const canQuickToggleSale = hasConfiguredDiscount(product);

                    return (
                      <div
                        key={product.id}
                        className="flex flex-col gap-3 py-4 first:pt-1 last:pb-1"
                      >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="truncate text-sm font-semibold text-zinc-950">
                                {product.name}
                              </p>
                              <Badge
                                label={product.isActive ? 'Activo' : 'Inactivo'}
                                variant={product.isActive ? 'success' : 'error'}
                              />
                              <Badge
                                label={product.category.name}
                                variant="neutral"
                              />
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
                              <span className="font-mono text-zinc-500">
                                /{product.slug}
                              </span>
                              <span>
                                {product.variants.length} variante
                                {product.variants.length === 1 ? '' : 's'}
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

                          <div className="flex shrink-0 flex-wrap items-center gap-2">
                            <Switch
                              label="Oferta"
                              size="sm"
                              value={product.isOnSale}
                              isLoading={isBusy}
                              isDisabled={!canQuickToggleSale && !product.isOnSale}
                              disabledMessage="Configura primero un porcentaje o precio promocional en Oferta"
                              onChange={(checked) =>
                                handleQuickToggleSale(product, checked)
                              }
                            />
                            <Button
                              label={isDiscountOpen ? 'Cerrar oferta' : 'Oferta'}
                              variant={isDiscountOpen ? 'primary' : 'secondary'}
                              size="sm"
                              icon={<Percent className="h-3.5 w-3.5" />}
                              onClick={() =>
                                setActivePanel(
                                  isDiscountOpen
                                    ? null
                                    : { productId: product.id, mode: 'discount' },
                                )
                              }
                            />
                            <Button
                              label={isVariantsOpen ? 'Cerrar variantes' : 'Variantes'}
                              variant={isVariantsOpen ? 'primary' : 'secondary'}
                              size="sm"
                              icon={<Boxes className="h-3.5 w-3.5" />}
                              onClick={() =>
                                setActivePanel(
                                  isVariantsOpen
                                    ? null
                                    : { productId: product.id, mode: 'variants' },
                                )
                              }
                            />
                            <Button
                              label="Editar producto"
                              variant="ghost"
                              size="sm"
                              icon={<Pencil className="h-3.5 w-3.5" />}
                              isIconOnly
                              onClick={() => {
                                setEditingProduct(product);
                                setFeedback(null);
                              }}
                            />
                            <Button
                              label={product.isActive ? 'Desactivar' : 'Activar'}
                              variant={product.isActive ? 'secondary' : 'primary'}
                              size="sm"
                              isLoading={isBusy}
                              onClick={() => handleToggleProductStatus(product)}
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
                              onClick={() => handleDeleteProduct(product)}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

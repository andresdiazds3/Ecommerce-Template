import { Button, Divider, Skeleton } from '@astryxdesign/core';
import {
  ArrowLeft,
  Check,
  CreditCard,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { catalogApi } from '@/features/catalog/api/catalog.api';
import { ProductGallery } from '@/features/catalog/components/ProductGallery';
import { VariantSelector } from '@/features/catalog/components/VariantSelector';
import type {
  PublicProduct,
  PublicProductImage,
  PublicProductVariant,
} from '@/features/catalog/dto/catalog.dto';
import { useCartStore } from '@/features/cart/store/cart.store';
import { extractApiErrorMessage } from '@/features/auth/api/auth.api';
import { AlertBanner } from '@/shared/components/ui/AlertBanner';
import { StatusTag } from '@/shared/components/ui/StatusTag';
import { formatCOP } from '@/shared/utils/currency';
import {
  findPrimaryImageForVariant,
  findVariantForImage,
} from '@/shared/utils/variantAttributes';

/**
 * Página de detalle de producto con galería sincronizada por color y selector de variantes (HU-11 / RF-03).
 */
export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const addItem = useCartStore((state) => state.addItem);
  const openDrawer = useCartStore((state) => state.openDrawer);

  const [state, setState] = useState<{
    loadedSlug: string;
    product: PublicProduct | null;
    error: string | null;
  }>({
    loadedSlug: '',
    product: null,
    error: null,
  });

  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    null,
  );
  const [variantSelectionSeq, setVariantSelectionSeq] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [cartNotice, setCartNotice] = useState<string | null>(null);

  const currentSlug = slug ?? '';
  const isLoading = state.loadedSlug !== currentSlug;

  useEffect(() => {
    if (!currentSlug) return;
    let active = true;

    catalogApi
      .getProductBySlug(currentSlug)
      .then((product) => {
        if (!active) return;
        setState({ loadedSlug: currentSlug, product, error: null });
        const defaultVariant =
          product.variants.find((v) => v.stock > 0) ??
          product.variants[0] ??
          null;
        setSelectedVariantId(defaultVariant?.id ?? null);
        setQuantity(1);
        setCartNotice(null);
      })
      .catch((error) => {
        if (!active) return;
        setState({
          loadedSlug: currentSlug,
          product: null,
          error: extractApiErrorMessage(error),
        });
      });

    return () => {
      active = false;
    };
  }, [currentSlug]);

  if (isLoading) {
    return (
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="aspect-[3/4] w-full overflow-hidden rounded-xl">
            <Skeleton width="100%" height="100%" />
          </div>
        </div>
        <div className="space-y-5 lg:col-span-5">
          <Skeleton width="35%" height={14} />
          <Skeleton width="80%" height={32} />
          <Skeleton width="45%" height={26} />
          <Skeleton width="100%" height={90} />
          <Skeleton width="100%" height={48} />
        </div>
      </div>
    );
  }

  if (state.error || !state.product) {
    return (
      <div className="mx-auto max-w-lg space-y-5 py-16 text-center">
        <h1 className="text-2xl font-semibold text-zinc-950">
          Producto no encontrado
        </h1>
        <p className="text-sm text-zinc-600">
          {state.error ??
            'Este producto ya no está disponible o el enlace es incorrecto.'}
        </p>
        <div>
          <Button
            label="Volver al catálogo"
            variant="primary"
            size="md"
            icon={<ArrowLeft className="h-4 w-4" />}
            onClick={() => navigate('/catalogo')}
          />
        </div>
      </div>
    );
  }

  const product = state.product;
  const selectedVariant: PublicProductVariant | null = selectedVariantId
    ? (product.variants.find((v) => v.id === selectedVariantId) ?? null)
    : null;

  const activePricing = selectedVariant?.pricing ?? product.pricing;
  const trackInventory = product.trackInventory ?? true;
  const availableStock = selectedVariant
    ? trackInventory
      ? selectedVariant.stock
      : 99
    : 0;
  const isOutOfStock = Boolean(
    selectedVariant && trackInventory && availableStock <= 0,
  );
  const canAddToCart = Boolean(selectedVariant) && !isOutOfStock;
  const safeQuantity = Math.min(
    Math.max(1, quantity),
    Math.max(1, availableStock),
  );

  function handleSelectVariant(variant: PublicProductVariant | null) {
    setSelectedVariantId(variant?.id ?? null);
    setVariantSelectionSeq((seq) => seq + 1);
    setQuantity(1);
    setCartNotice(null);
  }

  function handleSelectGalleryImage(image: PublicProductImage) {
    const matched = findVariantForImage(
      product.variants,
      image,
      selectedVariant,
      trackInventory,
    );
    if (matched && matched.id !== selectedVariant?.id) {
      setSelectedVariantId(matched.id);
      setQuantity(1);
      setCartNotice(null);
    }
  }

  function handleAddToCart() {
    if (!selectedVariant || isOutOfStock) return;

    const primaryImage = findPrimaryImageForVariant(
      product.images,
      selectedVariant,
    );

    addItem(
      {
        productId: product.id,
        productSlug: product.slug,
        productName: product.name,
        variantId: selectedVariant.id,
        variantLabel: selectedVariant.label,
        sku: selectedVariant.sku,
        imageUrl: primaryImage?.url ?? null,
        unitBasePrice: activePricing.basePrice,
        unitFinalPrice: activePricing.effectivePrice,
        maxStock: availableStock,
      },
      safeQuantity,
    );
    setCartNotice(
      `Agregado a tu bolsa: ${safeQuantity} × ${product.name} (${selectedVariant.label}).`,
    );
    openDrawer();
  }

  const showCategory =
    product.enableCategories !== false && product.category != null;

  return (
    <div className="space-y-8">
      {/* Breadcrumbs */}
      <nav
        aria-label="Ruta de navegación"
        className="flex flex-wrap items-center gap-2 text-xs text-zinc-500"
      >
        <Link to="/" className="hover:text-zinc-950">
          Inicio
        </Link>
        <span>/</span>
        <Link to="/catalogo" className="hover:text-zinc-950">
          Catálogo
        </Link>
        {showCategory && product.category ? (
          <>
            <span>/</span>
            <Link
              to={`/catalogo?category=${encodeURIComponent(product.category.slug)}`}
              className="hover:text-zinc-950"
            >
              {product.category.name}
            </Link>
          </>
        ) : null}
        <span>/</span>
        <span className="truncate font-medium text-zinc-950">
          {product.name}
        </span>
      </nav>

      {/* Contenido principal 2 columnas */}
      <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
        {/* Galería (7 columnas) */}
        <div className="lg:col-span-7">
          <ProductGallery
            key={product.id}
            productName={product.name}
            images={product.images}
            selectedVariant={selectedVariant}
            variantSelectionSeq={variantSelectionSeq}
            onSelectImage={handleSelectGalleryImage}
            discountPercent={
              activePricing.hasActiveDiscount
                ? activePricing.discountPercent
                : undefined
            }
          />
        </div>

        {/* Caja de compra sticky (5 columnas) */}
        <div className="space-y-6 lg:sticky lg:top-24 lg:col-span-5">
          <div className="space-y-2">
            {showCategory && product.category ? (
              <p className="text-[11px] font-semibold tracking-[0.18em] text-zinc-400 uppercase">
                {product.category.name}
              </p>
            ) : null}
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 sm:text-3xl">
              {product.name}
            </h1>

            {/* Precio efectivo en COP */}
            <div className="flex flex-wrap items-baseline gap-2.5 pt-1">
              <span className="text-2xl font-bold tracking-tight text-zinc-950">
                {formatCOP(activePricing.effectivePrice)}
              </span>
              {activePricing.hasActiveDiscount ? (
                <>
                  <span className="text-sm text-zinc-400 line-through">
                    {formatCOP(activePricing.basePrice)}
                  </span>
                  <StatusTag
                    label={`Ahorras ${formatCOP(activePricing.discountAmount)}`}
                    tone="solid"
                  />
                </>
              ) : null}
            </div>
          </div>

          <Divider />

          {/* Selector de variantes */}
          <VariantSelector
            variants={product.variants}
            variantAxes={product.variantAxes}
            selectedVariantId={selectedVariant?.id ?? null}
            trackInventory={trackInventory}
            onSelectVariant={handleSelectVariant}
          />

          {/* Disponibilidad monocromática */}
          <div className="flex items-center gap-2 text-xs">
            <span
              className={`h-2 w-2 rounded-[1px] ${
                !selectedVariant || isOutOfStock
                  ? 'border border-zinc-400 bg-transparent'
                  : trackInventory && availableStock <= 5
                    ? 'bg-zinc-500'
                    : 'bg-zinc-950'
              }`}
            />
            <span
              className={
                !selectedVariant || isOutOfStock
                  ? 'font-medium text-zinc-500'
                  : trackInventory && availableStock <= 5
                    ? 'font-medium text-zinc-950'
                    : 'text-zinc-600'
              }
            >
              {!selectedVariant
                ? 'Selecciona una opción para ver disponibilidad'
                : isOutOfStock
                  ? 'Agotado temporalmente'
                  : !trackInventory
                    ? 'Disponible'
                    : availableStock <= 5
                      ? `¡Últimas ${availableStock} unidad${availableStock === 1 ? '' : 'es'} disponibles!`
                      : `Disponible en stock (${availableStock} uds.)`}
            </span>
          </div>

          {/* Cantidad + CTA */}
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="inline-flex items-center justify-between rounded-lg border border-zinc-300 bg-white px-2 sm:w-32">
              <button
                type="button"
                aria-label="Disminuir cantidad"
                disabled={!canAddToCart || safeQuantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="flex h-10 w-8 items-center justify-center text-zinc-700 disabled:opacity-30"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="text-sm font-semibold text-zinc-950">
                {safeQuantity}
              </span>
              <button
                type="button"
                aria-label="Aumentar cantidad"
                disabled={!canAddToCart || safeQuantity >= availableStock}
                onClick={() =>
                  setQuantity((q) => Math.min(availableStock, q + 1))
                }
                className="flex h-10 w-8 items-center justify-center text-zinc-700 disabled:opacity-30"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex-1">
              <Button
                label={
                  !selectedVariant
                    ? 'Selecciona una opción'
                    : isOutOfStock
                      ? 'Agotado'
                      : 'Agregar al carrito'
                }
                variant="primary"
                size="lg"
                width="100%"
                icon={
                  cartNotice ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <ShoppingBag className="h-4 w-4" />
                  )
                }
                isDisabled={!canAddToCart}
                onClick={handleAddToCart}
              />
            </div>
          </div>

          {cartNotice ? (
            <AlertBanner variant="success" message={cartNotice} />
          ) : null}

          {/* Descripción y referencia SKU */}
          {product.description ? (
            <div className="space-y-2 pt-2">
              <h2 className="text-xs font-semibold tracking-[0.14em] text-zinc-950 uppercase">
                Descripción
              </h2>
              <p className="whitespace-pre-line text-sm leading-relaxed text-zinc-600">
                {product.description}
              </p>
            </div>
          ) : null}

          {selectedVariant ? (
            <p className="font-mono text-[11px] text-zinc-400">
              REF / SKU: {selectedVariant.sku}
            </p>
          ) : null}

          <Divider />

          {/* Garantías discretas */}
          <div className="space-y-2.5 text-xs text-zinc-600">
            <div className="flex items-center gap-2.5">
              <Truck className="h-4 w-4 shrink-0 text-zinc-900" />
              <span>Envíos a todo Colombia con número de guía.</span>
            </div>
            <div className="flex items-center gap-2.5">
              <CreditCard className="h-4 w-4 shrink-0 text-zinc-900" />
              <span>Paga con tarjeta, PSE o efectivo vía Mercado Pago.</span>
            </div>
            <div className="flex items-center gap-2.5">
              <MessageCircle className="h-4 w-4 shrink-0 text-zinc-900" />
              <span>También aceptamos transferencia directa por WhatsApp.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

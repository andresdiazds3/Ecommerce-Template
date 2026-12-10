import { Skeleton } from '@astryxdesign/core';
import { Image as ImageIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { PublicProduct } from '@/features/catalog/dto/catalog.dto';
import { resolveColorSwatch } from '@/shared/utils/colorSwatches';
import { formatCOP } from '@/shared/utils/currency';
import { getDistinctAxisValues } from '@/shared/utils/variantAttributes';

interface ProductCardProps {
  product: PublicProduct;
}

/**
 * Tarjeta editorial de producto inspirada en tiendas minimalistas (COS / Mattelsa / Apple):
 * - Foto vertical 3:4 sobre lienzo neutro sin bordes pesados.
 * - Intercambio suave a segunda foto en hover (escritorio).
 * - Swatches de color interactivos que cambian la foto usando `ProductImage.color`.
 */
export function ProductCard({ product }: ProductCardProps) {
  const [pinnedColor, setPinnedColor] = useState<string | null>(null);
  const [hoveredColor, setHoveredColor] = useState<string | null>(null);
  const activeColor = hoveredColor ?? pinnedColor;

  const distinctColors = useMemo(
    () => getDistinctAxisValues(product.variants, 'Color'),
    [product.variants],
  );

  const primaryImage =
    product.images.find((img) => img.isPrimary) ?? product.images[0] ?? null;

  const colorMatchedImage = useMemo(() => {
    if (!activeColor) return null;
    const target = activeColor.toLowerCase();
    return (
      product.images.find((img) => img.color?.trim().toLowerCase() === target) ??
      null
    );
  }, [product.images, activeColor]);

  const activeImage = colorMatchedImage ?? primaryImage;

  const secondaryHoverImage = useMemo(() => {
    if (colorMatchedImage) return null;
    return (
      product.images.find((img) => img.id !== primaryImage?.id) ?? null
    );
  }, [product.images, primaryImage, colorMatchedImage]);

  const displayPrice = product.hasVariantPricing
    ? product.minEffectivePrice
    : product.pricing.effectivePrice;

  return (
    <article className="group flex flex-col">
      <Link
        to={`/producto/${product.slug}`}
        className="relative block aspect-[3/4] w-full overflow-hidden rounded-[4px] bg-[#f4f4f2]"
      >
        {activeImage ? (
          <>
            <img
              src={activeImage.url}
              alt={product.name}
              loading="lazy"
              decoding="async"
              className={`h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] ${
                secondaryHoverImage ? 'group-hover:opacity-0' : ''
              }`}
            />
            {secondaryHoverImage ? (
              <img
                src={secondaryHoverImage.url}
                alt={`${product.name} — vista alternativa`}
                loading="lazy"
                decoding="async"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-0 transition-all duration-500 ease-out group-hover:scale-[1.03] group-hover:opacity-100"
              />
            ) : null}
          </>
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-zinc-400">
            <ImageIcon className="h-7 w-7 stroke-[1.5]" />
            <span className="text-[11px] tracking-wide uppercase">Sin foto</span>
          </div>
        )}

        {/* Etiquetas editoriales discretas */}
        <div className="pointer-events-none absolute left-2.5 top-2.5 flex flex-col gap-1.5">
          {product.pricing.hasActiveDiscount ? (
            <span className="inline-flex items-center rounded-[2px] bg-black px-2 py-0.5 font-mono text-[10px] font-medium tracking-[0.08em] text-white uppercase">
              {product.hasPartialDiscount
                ? `Hasta -${product.pricing.discountPercent}%`
                : `-${product.pricing.discountPercent}%`}
            </span>
          ) : null}
          {!product.hasStock ? (
            <span className="inline-flex items-center rounded-[2px] border border-zinc-300 bg-white/95 px-2 py-0.5 font-mono text-[10px] font-medium tracking-[0.08em] text-zinc-800 uppercase backdrop-blur-sm">
              Agotado
            </span>
          ) : null}
        </div>
      </Link>

      {/* Metadatos limpios debajo de la foto */}
      <div className="mt-3 flex flex-1 flex-col justify-between gap-2">
        <div className="space-y-1">
          <div className="flex items-start justify-between gap-2">
            <Link
              to={`/producto/${product.slug}`}
              className="line-clamp-1 text-sm font-medium text-zinc-950 transition-colors hover:text-zinc-600"
            >
              {product.name}
            </Link>
          </div>

          {product.enableCategories !== false && product.category ? (
            <p className="text-xs text-zinc-500">{product.category.name}</p>
          ) : null}
        </div>

        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div className="flex flex-wrap items-baseline gap-1.5">
            {product.hasVariantPricing ? (
              <span className="text-[11px] text-zinc-500">Desde</span>
            ) : null}
            <span className="text-sm font-semibold tracking-tight text-zinc-950">
              {formatCOP(displayPrice)}
            </span>
            {product.pricing.hasActiveDiscount && !product.hasVariantPricing ? (
              <span className="text-xs text-zinc-400 line-through">
                {formatCOP(product.basePrice)}
              </span>
            ) : null}
          </div>

          {/* Swatches de color interactivos */}
          {distinctColors.length > 0 ? (
            <div
              className="flex items-center gap-1.5"
              aria-label="Colores disponibles"
            >
              {distinctColors.slice(0, 4).map((color) => {
                const { hex, isLight } = resolveColorSwatch(color);
                const isSelected =
                  pinnedColor?.toLowerCase() === color.toLowerCase();

                return (
                  <button
                    key={color}
                    type="button"
                    title={
                      isSelected
                        ? `${color} (clic para deseleccionar)`
                        : color
                    }
                    aria-pressed={isSelected}
                    aria-label={`${isSelected ? 'Deseleccionar' : 'Ver'} color ${color}`}
                    onMouseEnter={() => setHoveredColor(color)}
                    onMouseLeave={() => setHoveredColor(null)}
                    onClick={() =>
                      setPinnedColor(isSelected ? null : color)
                    }
                    className={`h-3.5 w-3.5 rounded-[2px] transition-transform hover:scale-110 ${
                      isSelected
                        ? 'ring-1 ring-zinc-950 ring-offset-2'
                        : isLight
                          ? 'ring-1 ring-zinc-300'
                          : ''
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                );
              })}
              {distinctColors.length > 4 ? (
                <span className="text-[10px] font-medium text-zinc-400">
                  +{distinctColors.length - 4}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}

/** Placeholder de carga con dimensiones idénticas a `ProductCard` para evitar CLS. */
export function ProductCardSkeleton() {
  return (
    <div className="flex flex-col">
      <div className="aspect-[3/4] w-full overflow-hidden rounded-lg">
        <Skeleton width="100%" height="100%" />
      </div>
      <div className="mt-3 space-y-2">
        <Skeleton width="78%" height={16} />
        <Skeleton width="42%" height={13} />
        <Skeleton width="35%" height={15} />
      </div>
    </div>
  );
}

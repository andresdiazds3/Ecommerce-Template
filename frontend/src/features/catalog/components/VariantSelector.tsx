import { useMemo } from 'react';
import type { PublicProductVariant } from '@/features/catalog/dto/catalog.dto';
import { resolveColorSwatch } from '@/shared/utils/colorSwatches';
import { formatCOP } from '@/shared/utils/currency';

interface VariantSelectorProps {
  variants: PublicProductVariant[];
  selectedVariantId: string | null;
  trackInventory?: boolean;
  onSelectVariant: (variant: PublicProductVariant) => void;
}

/**
 * Selector universal de variantes (HU-11):
 * - Si el producto tiene `color` y `size` (ej. ropa), separa swatches de color + pills de talla.
 * - Si tiene un solo eje o presentaciones (ej. café 250g / 500g / 1kg), muestra pills con precio.
 */
export function VariantSelector({
  variants,
  selectedVariantId,
  trackInventory = true,
  onSelectVariant,
}: VariantSelectorProps) {
  const selectedVariant =
    variants.find((v) => v.id === selectedVariantId) ?? variants[0] ?? null;

  const distinctColors = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const v of variants) {
      const c = v.color?.trim();
      if (!c) continue;
      const key = c.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push(c);
      }
    }
    return list;
  }, [variants]);

  const hasSizes = useMemo(
    () => variants.some((v) => Boolean(v.size?.trim())),
    [variants],
  );

  const hasPartialDiscount = useMemo(() => {
    const withDiscount = variants.filter(
      (v) => v.pricing.hasActiveDiscount,
    ).length;
    return withDiscount > 0 && withDiscount < variants.length;
  }, [variants]);

  const renderPartialDiscountTag = (
    variant: PublicProductVariant,
    isSelected: boolean,
    withLeadingMargin = false,
  ) => {
    if (!hasPartialDiscount || !variant.pricing.hasActiveDiscount) return null;
    return (
      <span
        className={`${withLeadingMargin ? 'ml-1.5 ' : ''}text-[10px] font-semibold ${
          isSelected ? 'text-emerald-300' : 'text-emerald-700'
        }`}
      >
        -{variant.pricing.discountPercent}%
      </span>
    );
  };

  const useTwoAxis = distinctColors.length > 0 && hasSizes;

  if (variants.length === 0) {
    return (
      <p className="text-xs text-zinc-500">
        Este producto aún no tiene opciones disponibles.
      </p>
    );
  }

  if (useTwoAxis) {
    const activeColor =
      selectedVariant?.color?.trim() ?? distinctColors[0] ?? '';

    const variantsForColor = variants.filter(
      (v) => v.color?.trim().toLowerCase() === activeColor.toLowerCase(),
    );

    function handleSelectColor(color: string) {
      const matching = variants.filter(
        (v) => v.color?.trim().toLowerCase() === color.toLowerCase(),
      );
      // Conserva la talla actual si existe y está disponible; si no, elige la primera disponible
      const isVariantAvailable = (v: PublicProductVariant) =>
        !trackInventory || v.stock > 0;
      const sameSize = selectedVariant?.size
        ? matching.find(
            (v) =>
              v.size?.trim().toLowerCase() ===
                selectedVariant.size?.trim().toLowerCase() &&
              isVariantAvailable(v),
          )
        : undefined;
      const firstInStock = matching.find(isVariantAvailable);
      const next = sameSize ?? firstInStock ?? matching[0];
      if (next) onSelectVariant(next);
    }

    return (
      <div className="space-y-5">
        {/* Eje 1: Color */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-zinc-950">
              Color:{' '}
              <span className="font-normal text-zinc-600">{activeColor}</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {distinctColors.map((color) => {
              const { hex, isLight } = resolveColorSwatch(color);
              const isSelected =
                color.toLowerCase() === activeColor.toLowerCase();
              const colorHasStock =
                !trackInventory ||
                variants.some(
                  (v) =>
                    v.color?.trim().toLowerCase() === color.toLowerCase() &&
                    v.stock > 0,
                );

              return (
                <button
                  key={color}
                  type="button"
                  title={color}
                  aria-label={`Seleccionar color ${color}`}
                  onClick={() => handleSelectColor(color)}
                  className={`relative flex h-8 w-8 items-center justify-center rounded-full transition ${
                    isSelected
                      ? 'ring-2 ring-zinc-950 ring-offset-2'
                      : isLight
                        ? 'ring-1 ring-zinc-300 hover:ring-zinc-500'
                        : 'hover:scale-105'
                  } ${!colorHasStock ? 'opacity-45' : ''}`}
                  style={{ backgroundColor: hex }}
                />
              );
            })}
          </div>
        </div>

        {/* Eje 2: Talla */}
        <div className="space-y-2.5">
          <p className="text-xs font-medium text-zinc-950">Talla</p>
          <div className="flex flex-wrap gap-2">
            {variantsForColor.map((variant) => {
              const isSelected = variant.id === selectedVariant?.id;
              const isOutOfStock = trackInventory && variant.stock <= 0;

              return (
                <button
                  key={variant.id}
                  type="button"
                  disabled={isOutOfStock}
                  onClick={() => onSelectVariant(variant)}
                  className={`min-w-[3rem] rounded-lg border px-3.5 py-2 text-xs font-medium transition ${
                    isSelected
                      ? 'border-zinc-950 bg-zinc-950 text-white'
                      : isOutOfStock
                        ? 'cursor-not-allowed border-zinc-200 bg-zinc-50 text-zinc-400 line-through'
                        : 'border-zinc-300 bg-white text-zinc-900 hover:border-zinc-950'
                  }`}
                >
                  <span>{variant.size || variant.label}</span>
                  {renderPartialDiscountTag(variant, isSelected, true)}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // Selector de 1 eje (presentaciones / gramajes / talla única)
  return (
    <div className="space-y-2.5">
      <p className="text-xs font-medium text-zinc-950">Opción</p>
      <div className="flex flex-wrap gap-2">
        {variants.map((variant) => {
          const isSelected = variant.id === selectedVariant?.id;
          const isOutOfStock = trackInventory && variant.stock <= 0;

          return (
            <button
              key={variant.id}
              type="button"
              disabled={isOutOfStock}
              onClick={() => onSelectVariant(variant)}
              className={`flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition ${
                isSelected
                  ? 'border-zinc-950 bg-zinc-950 text-white'
                  : isOutOfStock
                    ? 'cursor-not-allowed border-zinc-200 bg-zinc-50 text-zinc-400 line-through'
                    : 'border-zinc-300 bg-white text-zinc-900 hover:border-zinc-950'
              }`}
            >
              <span>{variant.label}</span>
              {renderPartialDiscountTag(variant, isSelected)}
              {variant.priceOverride != null ? (
                <span
                  className={
                    isSelected ? 'text-zinc-300' : 'text-zinc-500'
                  }
                >
                  · {formatCOP(variant.pricing.effectivePrice)}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

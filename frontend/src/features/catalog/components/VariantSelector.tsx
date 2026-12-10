import { useMemo, useState } from 'react';
import type { PublicProductVariant } from '@/features/catalog/dto/catalog.dto';
import { resolveColorSwatch } from '@/shared/utils/colorSwatches';
import { formatCOP } from '@/shared/utils/currency';
import {
  getDistinctAxisValues,
  getProductVariantAxes,
  getVariantAxisValue,
  isColorAxisName,
} from '@/shared/utils/variantAttributes';

interface VariantSelectorProps {
  variants: PublicProductVariant[];
  variantAxes?: string[];
  selectedVariantId: string | null;
  trackInventory?: boolean;
  onSelectVariant: (variant: PublicProductVariant | null) => void;
}

/**
 * Selector universal de variantes multi-eje (dinámico + retrocompatible):
 * - Si el producto define atributos (`Gramaje`, `Color` + `Talla`, `Sabor` + `Tamaño`, etc.),
 *   renderiza cada eje con su título real y muestras visuales para ejes de tipo Color.
 * - Permite deseleccionar haciendo clic de nuevo sobre el valor activo (o desde "Limpiar").
 */
export function VariantSelector({
  variants,
  variantAxes,
  selectedVariantId,
  trackInventory = true,
  onSelectVariant,
}: VariantSelectorProps) {
  const selectedVariant =
    variants.find((v) => v.id === selectedVariantId) ?? null;

  const axes = useMemo(
    () => getProductVariantAxes(variantAxes, variants),
    [variantAxes, variants],
  );

  // Selección parcial por eje cuando el usuario filtra o deselecciona un eje en modo multi-eje
  const [partialSelection, setPartialSelection] = useState<
    Record<string, string>
  >({});

  const activeSelection = useMemo<Record<string, string>>(() => {
    if (selectedVariant) {
      const map: Record<string, string> = {};
      for (const axis of axes) {
        const val = getVariantAxisValue(selectedVariant, axis);
        if (val) map[axis] = val;
      }
      return map;
    }
    return partialSelection;
  }, [selectedVariant, axes, partialSelection]);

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
        className={`${withLeadingMargin ? 'ml-1.5 ' : ''}font-mono text-[10px] font-semibold ${
          isSelected ? 'text-zinc-300' : 'text-zinc-900'
        }`}
      >
        -{variant.pricing.discountPercent}%
      </span>
    );
  };

  if (variants.length === 0) {
    return (
      <p className="text-xs text-zinc-500">
        Este producto aún no tiene opciones disponibles.
      </p>
    );
  }

  const isAvailable = (v: PublicProductVariant) =>
    !trackInventory || v.stock > 0;

  // Modo multi-eje (2 o 3 atributos, ej. Color + Talla, Sabor + Gramaje)
  if (axes.length >= 2) {
    const handleAxisToggle = (axis: string, value: string) => {
      const currentVal = activeSelection[axis];
      const isSameValue =
        currentVal?.toLowerCase() === value.toLowerCase();

      if (isSameValue) {
        const nextSelection = { ...activeSelection };
        delete nextSelection[axis];
        setPartialSelection(nextSelection);
        onSelectVariant(null);
        return;
      }

      const nextSelection = { ...activeSelection, [axis]: value };
      const exactMatches = variants.filter((variant) =>
        Object.entries(nextSelection).every(
          ([k, expected]) =>
            getVariantAxisValue(variant, k)?.toLowerCase() ===
            expected.toLowerCase(),
        ),
      );

      // Si hay coincidencia exacta con todos los ejes seleccionados
      const exactBest =
        exactMatches.find(isAvailable) ?? exactMatches[0] ?? null;

      if (exactBest && Object.keys(nextSelection).length === axes.length) {
        setPartialSelection({});
        onSelectVariant(exactBest);
        return;
      }

      // Si el usuario cambió el eje principal (ej. otro Color), intentar conservar el resto si existe
      const byChangedAxis = variants.filter(
        (variant) =>
          getVariantAxisValue(variant, axis)?.toLowerCase() ===
          value.toLowerCase(),
      );

      if (exactBest) {
        setPartialSelection(nextSelection);
        onSelectVariant(exactBest);
        return;
      }

      const fallback =
        byChangedAxis.find(isAvailable) ?? byChangedAxis[0] ?? null;
      setPartialSelection({ [axis]: value });
      onSelectVariant(fallback);
    };

    const handleClearSelection = () => {
      setPartialSelection({});
      onSelectVariant(null);
    };

    const hasAnySelection = Object.keys(activeSelection).length > 0;

    return (
      <div className="space-y-5">
        {axes.map((axis, axisIndex) => {
          const isColorAxis = isColorAxisName(axis);
          const allValues = getDistinctAxisValues(variants, axis);
          const selectedValue = activeSelection[axis] ?? null;

          // Para ejes secundarios, filtrar disponibilidad respecto a los ejes anteriores seleccionados
          const priorSelections = axes
            .slice(0, axisIndex)
            .map((priorAxis) => [priorAxis, activeSelection[priorAxis]] as const)
            .filter((entry): entry is readonly [string, string] =>
              Boolean(entry[1]),
            );

          return (
            <div key={axis} className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-zinc-950">
                  {axis}
                  {selectedValue ? (
                    <>
                      :{' '}
                      <span className="font-normal text-zinc-600">
                        {selectedValue}
                      </span>
                    </>
                  ) : null}
                </span>

                {axisIndex === 0 && hasAnySelection ? (
                  <button
                    type="button"
                    onClick={handleClearSelection}
                    className="text-[11px] font-medium text-zinc-500 underline-offset-4 transition-colors hover:text-zinc-950 hover:underline"
                  >
                    Limpiar selección
                  </button>
                ) : null}
              </div>

              {isColorAxis ? (
                <div className="flex flex-wrap items-center gap-2.5">
                  {allValues.map((colorValue) => {
                    const { hex, isLight } = resolveColorSwatch(colorValue);
                    const isSelected =
                      selectedValue?.toLowerCase() === colorValue.toLowerCase();
                    const colorHasStock = variants.some(
                      (v) =>
                        getVariantAxisValue(v, axis)?.toLowerCase() ===
                          colorValue.toLowerCase() && isAvailable(v),
                    );

                    return (
                      <button
                        key={colorValue}
                        type="button"
                        title={
                          isSelected
                            ? `${colorValue} (clic para deseleccionar)`
                            : colorValue
                        }
                        aria-pressed={isSelected}
                        aria-label={`${isSelected ? 'Deseleccionar' : 'Seleccionar'} ${axis} ${colorValue}`}
                        onClick={() => handleAxisToggle(axis, colorValue)}
                        className={`relative flex h-7 w-7 items-center justify-center rounded-[3px] transition ${
                          isSelected
                            ? 'ring-2 ring-zinc-950 ring-offset-2'
                            : isLight
                              ? 'ring-1 ring-zinc-300 hover:ring-zinc-600'
                              : 'hover:scale-105'
                        } ${!colorHasStock ? 'opacity-40' : ''}`}
                        style={{ backgroundColor: hex }}
                      />
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {allValues.map((optionValue) => {
                    const isSelected =
                      selectedValue?.toLowerCase() ===
                      optionValue.toLowerCase();

                    const matchingVariants = variants.filter((v) => {
                      const matchesThis =
                        getVariantAxisValue(v, axis)?.toLowerCase() ===
                        optionValue.toLowerCase();
                      if (!matchesThis) return false;
                      return priorSelections.every(
                        ([priorAxis, priorVal]) =>
                          getVariantAxisValue(v, priorAxis)?.toLowerCase() ===
                          priorVal.toLowerCase(),
                      );
                    });

                    const isOutOfStock =
                      matchingVariants.length === 0 ||
                      (trackInventory &&
                        !matchingVariants.some((v) => v.stock > 0));
                    const representativeVariant =
                      matchingVariants.find(isAvailable) ??
                      matchingVariants[0] ??
                      null;

                    return (
                      <button
                        key={optionValue}
                        type="button"
                        disabled={isOutOfStock && !isSelected}
                        aria-pressed={isSelected}
                        onClick={() => handleAxisToggle(axis, optionValue)}
                        className={`min-w-[3rem] rounded-[4px] border px-3.5 py-2 text-xs font-medium transition ${
                          isSelected
                            ? 'border-zinc-950 bg-zinc-950 text-white'
                            : isOutOfStock
                              ? 'cursor-not-allowed border-zinc-200 bg-zinc-50 text-zinc-400 line-through'
                              : 'border-zinc-300 bg-white text-zinc-900 hover:border-zinc-950'
                        }`}
                      >
                        <span>{optionValue}</span>
                        {representativeVariant
                          ? renderPartialDiscountTag(
                              representativeVariant,
                              isSelected,
                              true,
                            )
                          : null}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  // Modo 1 eje (ej. Gramaje: 500 gr / 1000 gr, o solo Color, o etiqueta libre)
  const singleAxis = axes[0] ?? null;
  const isSingleColorAxis = singleAxis ? isColorAxisName(singleAxis) : false;

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-zinc-950">
          {singleAxis ?? 'Opción'}
          {selectedVariant && singleAxis ? (
            <>
              :{' '}
              <span className="font-normal text-zinc-600">
                {getVariantAxisValue(selectedVariant, singleAxis) ??
                  selectedVariant.label}
              </span>
            </>
          ) : null}
        </span>

        {selectedVariant ? (
          <button
            type="button"
            onClick={() => onSelectVariant(null)}
            className="text-[11px] font-medium text-zinc-500 underline-offset-4 transition-colors hover:text-zinc-950 hover:underline"
          >
            Limpiar
          </button>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-2">
        {variants.map((variant) => {
          const isSelected = variant.id === selectedVariant?.id;
          const isOutOfStock = trackInventory && variant.stock <= 0;
          const displayLabel = singleAxis
            ? (getVariantAxisValue(variant, singleAxis) ?? variant.label)
            : variant.label;

          if (isSingleColorAxis) {
            const { hex, isLight } = resolveColorSwatch(displayLabel);
            return (
              <button
                key={variant.id}
                type="button"
                disabled={isOutOfStock && !isSelected}
                aria-pressed={isSelected}
                title={
                  isSelected
                    ? `${displayLabel} (clic para deseleccionar)`
                    : displayLabel
                }
                onClick={() => onSelectVariant(isSelected ? null : variant)}
                className={`inline-flex items-center gap-2 rounded-[4px] border px-3 py-1.5 text-xs font-medium transition ${
                  isSelected
                    ? 'border-zinc-950 bg-zinc-950 text-white'
                    : isOutOfStock
                      ? 'cursor-not-allowed border-zinc-200 bg-zinc-50 text-zinc-400 line-through'
                      : 'border-zinc-300 bg-white text-zinc-900 hover:border-zinc-950'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-3 w-3 shrink-0 rounded-[2px] ${
                    isLight ? 'ring-1 ring-zinc-300' : ''
                  }`}
                  style={{ backgroundColor: hex }}
                />
                <span>{displayLabel}</span>
                {renderPartialDiscountTag(variant, isSelected)}
              </button>
            );
          }

          return (
            <button
              key={variant.id}
              type="button"
              disabled={isOutOfStock && !isSelected}
              aria-pressed={isSelected}
              onClick={() => onSelectVariant(isSelected ? null : variant)}
              className={`flex items-center gap-2 rounded-[4px] border px-3.5 py-2 text-xs font-medium transition ${
                isSelected
                  ? 'border-zinc-950 bg-zinc-950 text-white'
                  : isOutOfStock
                    ? 'cursor-not-allowed border-zinc-200 bg-zinc-50 text-zinc-400 line-through'
                    : 'border-zinc-300 bg-white text-zinc-900 hover:border-zinc-950'
              }`}
            >
              <span>{displayLabel}</span>
              {renderPartialDiscountTag(variant, isSelected)}
              {variant.priceOverride != null ? (
                <span
                  className={isSelected ? 'text-zinc-300' : 'text-zinc-500'}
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

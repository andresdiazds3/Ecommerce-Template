import {
  Button,
  Divider,
  SegmentedControl,
  SegmentedControlItem,
  Switch,
} from '@astryxdesign/core';
import { Check, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  hasConfiguredDiscount,
  type AdminProductItem,
  type UpdateProductDiscountPayload,
} from '@/features/admin/products/dto/adminProducts.dto';
import { FormField } from '@/shared/components/ui/FormField';
import { StatusTag } from '@/shared/components/ui/StatusTag';
import { formatCOP } from '@/shared/utils/currency';

type DiscountMode = 'percent' | 'salePrice';
type DiscountScope = 'all' | 'selected';

interface ProductDiscountPanelProps {
  product: AdminProductItem;
  isSaving: boolean;
  onSaveDiscount: (
    productId: string,
    payload: UpdateProductDiscountPayload,
  ) => Promise<boolean>;
  onClose: () => void;
}

/**
 * Panel administrativo de descuentos simples por producto (HU-08 / RF-04 / RF-18).
 * Permite definir porcentaje (1–99%) o precio promocional directo en COP y activar/desactivar `isOnSale`.
 */
export function ProductDiscountPanel({
  product,
  isSaving,
  onSaveDiscount,
  onClose,
}: ProductDiscountPanelProps) {
  const initialMode: DiscountMode =
    product.salePrice != null && product.discountPercent == null
      ? 'salePrice'
      : 'percent';

  const hasExistingPartialScope =
    product.variants.length > 0 &&
    product.variants.some((v) => !v.applyDiscount);

  const [mode, setMode] = useState<DiscountMode>(initialMode);
  const [scope, setScope] = useState<DiscountScope>(
    hasExistingPartialScope ? 'selected' : 'all',
  );
  const [selectedVariantIds, setSelectedVariantIds] = useState<string[]>(() =>
    product.variants.filter((v) => v.applyDiscount).map((v) => v.id),
  );
  const [percentInput, setPercentInput] = useState(
    product.discountPercent != null ? String(product.discountPercent) : '',
  );
  const [salePriceInput, setSalePriceInput] = useState(
    product.salePrice != null ? String(product.salePrice) : '',
  );
  const [isOnSale, setIsOnSale] = useState(product.isOnSale);
  const [fieldError, setFieldError] = useState<string | undefined>(undefined);
  const [scopeError, setScopeError] = useState<string | undefined>(undefined);

  function computeVariantPreviewPrice(variantBase: number): number | null {
    if (mode === 'percent') {
      const pct = Number.parseInt(percentInput, 10);
      if (Number.isInteger(pct) && pct >= 1 && pct <= 99) {
        return Math.max(1, Math.round((variantBase * (100 - pct)) / 100));
      }
      return null;
    }

    const sp = Number.parseInt(salePriceInput, 10);
    if (Number.isInteger(sp) && sp > 0 && sp < variantBase) {
      return sp;
    }
    return null;
  }

  function toggleVariantSelection(variantId: string) {
    setScopeError(undefined);
    setSelectedVariantIds((prev) =>
      prev.includes(variantId)
        ? prev.filter((id) => id !== variantId)
        : [...prev, variantId],
    );
  }

  // Vista previa local del precio efectivo (el cálculo oficial siempre viene del backend)
  const previewPrice = computeVariantPreviewPrice(product.basePrice);

  const previewSavings =
    previewPrice != null ? product.basePrice - previewPrice : 0;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldError(undefined);
    setScopeError(undefined);

    const variantIdsPayload =
      product.variants.length === 0 || scope === 'all'
        ? null
        : selectedVariantIds;

    if (Array.isArray(variantIdsPayload) && variantIdsPayload.length === 0) {
      setScopeError('Selecciona al menos una variante para aplicar la oferta.');
      return;
    }

    if (mode === 'percent') {
      const pct = Number.parseInt(percentInput, 10);
      if (!Number.isInteger(pct) || pct < 1 || pct > 99) {
        setFieldError('Ingresa un porcentaje entero entre 1% y 99%');
        return;
      }

      await onSaveDiscount(product.id, {
        isOnSale,
        discountPercent: pct,
        variantIds: variantIdsPayload,
      });
      return;
    }

    const sp = Number.parseInt(salePriceInput, 10);
    if (!Number.isInteger(sp) || sp <= 0 || sp >= product.basePrice) {
      setFieldError(
        `Ingresa un precio entero mayor a $0 y menor a ${formatCOP(product.basePrice)}`,
      );
      return;
    }

    await onSaveDiscount(product.id, {
      isOnSale,
      salePrice: sp,
      variantIds: variantIdsPayload,
    });
  }

  async function handleClearDiscount() {
    setFieldError(undefined);
    setScopeError(undefined);
    const ok = await onSaveDiscount(product.id, {
      isOnSale: false,
      discountPercent: null,
      salePrice: null,
      variantIds: null,
    });
    if (ok) {
      setPercentInput('');
      setSalePriceInput('');
      setScope('all');
      setSelectedVariantIds(product.variants.map((v) => v.id));
      setIsOnSale(false);
    }
  }

  return (
    <div className="flex max-h-[calc(88dvh-2.5rem)] flex-col gap-4">
      <div className="flex shrink-0 items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-[10px] tracking-[0.18em] text-zinc-400 uppercase">
              Descuento
            </p>
            <h2 className="mt-0.5 truncate text-base font-semibold text-zinc-950">
              Oferta y descuento
            </h2>
            <p className="truncate text-xs text-zinc-500">
              {product.name} · Precio base {formatCOP(product.basePrice)}
            </p>
          </div>

          <Button
            label="Cerrar panel de oferta"
            variant="ghost"
            size="sm"
            icon={<X className="h-4 w-4" />}
            isIconOnly
            onClick={onClose}
          />
        </div>

        <Divider />

        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col gap-4"
          noValidate
        >
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
          <div className="space-y-2">
            <p className="text-xs font-medium text-zinc-700">
              Tipo de descuento simple
            </p>
            <SegmentedControl
              label="Tipo de descuento"
              value={mode}
              onChange={(next) => {
                setMode(next === 'salePrice' ? 'salePrice' : 'percent');
                setFieldError(undefined);
              }}
              layout="fill"
              size="md"
            >
              <SegmentedControlItem value="percent" label="Porcentaje (1–99%)" />
              <SegmentedControlItem
                value="salePrice"
                label="Precio promocional (COP)"
              />
            </SegmentedControl>
          </div>

          {mode === 'percent' ? (
            <FormField
              label="Porcentaje de descuento (%)"
              name="discountPercent"
              inputMode="numeric"
              value={percentInput}
              onChange={(val) =>
                setPercentInput(val.replace(/[^\d]/g, '').slice(0, 2))
              }
              error={fieldError}
              placeholder="Ej. 15"
            />
          ) : (
            <FormField
              label="Precio promocional directo (COP)"
              name="salePrice"
              inputMode="numeric"
              value={salePriceInput}
              onChange={(val) => setSalePriceInput(val.replace(/[^\d]/g, ''))}
              error={fieldError}
              placeholder={`Menor a ${product.basePrice}`}
            />
          )}

          {previewPrice != null ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-zinc-500 line-through">
                  {formatCOP(product.basePrice)}
                </span>
                <span className="font-bold text-zinc-950">
                  {formatCOP(previewPrice)}
                </span>
              </div>
              <StatusTag
                label={`Ahorro ${formatCOP(previewSavings)}`}
                tone="solid"
              />
            </div>
          ) : null}

          {/* Alcance de la oferta: todas las variantes o variantes seleccionadas (FIX-02) */}
          {product.variants.length > 0 ? (
            <div className="space-y-2.5">
              <p className="text-xs font-medium text-zinc-700">
                Aplicar oferta a
              </p>
              <SegmentedControl
                label="Alcance de la oferta"
                value={scope}
                onChange={(next) => {
                  const nextScope = next === 'selected' ? 'selected' : 'all';
                  setScope(nextScope);
                  setScopeError(undefined);
                  if (
                    nextScope === 'selected' &&
                    selectedVariantIds.length === 0
                  ) {
                    setSelectedVariantIds(product.variants.map((v) => v.id));
                  }
                }}
                layout="fill"
                size="md"
              >
                <SegmentedControlItem
                  value="all"
                  label={`Todas (${product.variants.length})`}
                />
                <SegmentedControlItem
                  value="selected"
                  label="Variantes específicas"
                />
              </SegmentedControl>

              {scope === 'selected' ? (
                <div className="space-y-2 rounded-lg border border-zinc-200 bg-zinc-50/70 p-3">
                  <div className="flex items-center justify-between text-xs text-zinc-600">
                    <span>
                      Seleccionadas:{' '}
                      <strong className="text-zinc-950">
                        {selectedVariantIds.length}
                      </strong>{' '}
                      de {product.variants.length}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setScopeError(undefined);
                          setSelectedVariantIds(
                            product.variants.map((v) => v.id),
                          );
                        }}
                        className="font-medium text-zinc-700 underline-offset-2 hover:text-zinc-950 hover:underline"
                      >
                        Todas
                      </button>
                      <span className="text-zinc-300">·</span>
                      <button
                        type="button"
                        onClick={() => setSelectedVariantIds([])}
                        className="font-medium text-zinc-500 underline-offset-2 hover:text-zinc-950 hover:underline"
                      >
                        Ninguna
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    {product.variants.map((variant) => {
                      const isChecked = selectedVariantIds.includes(variant.id);
                      const variantBase =
                        variant.priceOverride ?? product.basePrice;
                      const variantDiscounted = isChecked
                        ? computeVariantPreviewPrice(variantBase)
                        : null;

                      return (
                        <button
                          key={variant.id}
                          type="button"
                          onClick={() => toggleVariantSelection(variant.id)}
                          className={`flex w-full items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-left text-xs transition ${
                            isChecked
                              ? 'border-zinc-900 bg-white text-zinc-950'
                              : 'border-zinc-200 bg-white/60 text-zinc-500 hover:border-zinc-300'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                isChecked
                                  ? 'border-zinc-950 bg-zinc-950 text-white'
                                  : 'border-zinc-300 bg-white'
                              }`}
                            >
                              {isChecked ? <Check className="h-3 w-3" /> : null}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-medium">
                                {variant.label}
                              </p>
                              <p className="truncate font-mono text-[11px] text-zinc-400">
                                {variant.sku}
                              </p>
                            </div>
                          </div>

                          <div className="shrink-0 text-right">
                            {variantDiscounted != null ? (
                              <div className="flex items-baseline gap-1.5">
                                <span className="text-[11px] text-zinc-400 line-through">
                                  {formatCOP(variantBase)}
                                </span>
                                <span className="font-semibold text-zinc-950">
                                  {formatCOP(variantDiscounted)}
                                </span>
                              </div>
                            ) : (
                              <span className="font-medium text-zinc-600">
                                {formatCOP(variantBase)}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {scopeError ? (
                    <p className="text-xs font-medium text-red-600">
                      {scopeError}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}

          <Switch
            label="Activar oferta en tienda (isOnSale)"
            description="Si está desactivado, se guarda la configuración pero se cobra el precio base."
            value={isOnSale}
            onChange={(checked) => setIsOnSale(checked)}
            labelPosition="start"
            labelSpacing="spread"
            width="100%"
          />
          </div>

          <div className="flex shrink-0 flex-col gap-2 border-t border-zinc-200 pt-3 sm:flex-row">
            <Button
              type="submit"
              label="Guardar oferta"
              variant="primary"
              size="md"
              width="100%"
              isLoading={isSaving}
            />
            {hasConfiguredDiscount(product) ? (
              <Button
                type="button"
                label="Quitar descuento"
                variant="secondary"
                size="md"
                isDisabled={isSaving}
                onClick={handleClearDiscount}
              />
            ) : null}
          </div>
        </form>
    </div>
  );
}

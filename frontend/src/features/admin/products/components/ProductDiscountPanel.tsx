import {
  Badge,
  Button,
  Card,
  Divider,
  SegmentedControl,
  SegmentedControlItem,
  Switch,
} from '@astryxdesign/core';
import { Percent, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  hasConfiguredDiscount,
  type AdminProductItem,
  type UpdateProductDiscountPayload,
} from '@/features/admin/products/dto/adminProducts.dto';
import { FormField } from '@/shared/components/ui/FormField';
import { formatCOP } from '@/shared/utils/currency';

type DiscountMode = 'percent' | 'salePrice';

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

  const [mode, setMode] = useState<DiscountMode>(initialMode);
  const [percentInput, setPercentInput] = useState(
    product.discountPercent != null ? String(product.discountPercent) : '',
  );
  const [salePriceInput, setSalePriceInput] = useState(
    product.salePrice != null ? String(product.salePrice) : '',
  );
  const [isOnSale, setIsOnSale] = useState(product.isOnSale);
  const [fieldError, setFieldError] = useState<string | undefined>(undefined);

  // Vista previa local del precio efectivo (el cálculo oficial siempre viene del backend)
  const previewPrice = (() => {
    if (mode === 'percent') {
      const pct = Number.parseInt(percentInput, 10);
      if (Number.isInteger(pct) && pct >= 1 && pct <= 99) {
        return Math.max(1, Math.round((product.basePrice * (100 - pct)) / 100));
      }
      return null;
    }

    const sp = Number.parseInt(salePriceInput, 10);
    if (Number.isInteger(sp) && sp > 0 && sp < product.basePrice) {
      return sp;
    }
    return null;
  })();

  const previewSavings =
    previewPrice != null ? product.basePrice - previewPrice : 0;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldError(undefined);

    if (mode === 'percent') {
      const pct = Number.parseInt(percentInput, 10);
      if (!Number.isInteger(pct) || pct < 1 || pct > 99) {
        setFieldError('Ingresa un porcentaje entero entre 1% y 99%');
        return;
      }

      await onSaveDiscount(product.id, {
        isOnSale,
        discountPercent: pct,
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
    });
  }

  async function handleClearDiscount() {
    setFieldError(undefined);
    const ok = await onSaveDiscount(product.id, {
      isOnSale: false,
      discountPercent: null,
      salePrice: null,
    });
    if (ok) {
      setPercentInput('');
      setSalePriceInput('');
      setIsOnSale(false);
    }
  }

  return (
    <Card elevation="low" padding={5} width="100%">
      <div className="space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-black text-white">
              <Percent className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-base font-semibold text-zinc-950">
                Oferta y descuento
              </h2>
              <p className="truncate text-xs text-zinc-500">
                {product.name} · Precio base {formatCOP(product.basePrice)}
              </p>
            </div>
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

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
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
              <Badge
                label={`Ahorro ${formatCOP(previewSavings)}`}
                variant="success"
              />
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

          <div className="flex flex-col gap-2 sm:flex-row">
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
    </Card>
  );
}

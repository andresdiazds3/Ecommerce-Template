import { Button, Card, Divider, TextInput } from '@astryxdesign/core';
import { Check, Minus, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  getActiveProductStock,
  variantFormSchema,
  type AdminProductItem,
  type AdminProductVariant,
  type VariantFormValues,
} from '@/features/admin/products/dto/adminProducts.dto';
import { FormField } from '@/shared/components/ui/FormField';
import { StatusTag, type StatusTagTone } from '@/shared/components/ui/StatusTag';
import { formatCOP } from '@/shared/utils/currency';
import {
  getVariantAttributeMap,
  getVariantAxisValue,
} from '@/shared/utils/variantAttributes';
import { mapZodFieldErrors } from '@/shared/utils/zodErrors';

interface ProductVariantsPanelProps {
  product: AdminProductItem;
  trackInventory: boolean;
  busyVariantId: string | null;
  isSavingVariant: boolean;
  onSaveVariant: (
    productId: string,
    values: VariantFormValues,
    editingVariantId: string | null,
  ) => Promise<boolean>;
  onUpdateStock: (
    productId: string,
    variantId: string,
    nextStock: number,
  ) => Promise<void>;
  onToggleVariantStatus: (
    productId: string,
    variant: AdminProductVariant,
  ) => Promise<void>;
  onDeleteVariant: (
    productId: string,
    variant: AdminProductVariant,
  ) => Promise<void>;
  onClose: () => void;
}

/**
 * Panel administrativo de variantes (color/talla/etiqueta/SKU) e inventario por producto (HU-07).
 */
export function ProductVariantsPanel({
  product,
  trackInventory,
  busyVariantId,
  isSavingVariant,
  onSaveVariant,
  onUpdateStock,
  onToggleVariantStatus,
  onDeleteVariant,
  onClose,
}: ProductVariantsPanelProps) {
  const configuredAxes = product.variantAxes ?? [];
  const hasCustomAxes = configuredAxes.length > 0;

  const [editingVariantId, setEditingVariantId] = useState<string | null>(null);
  const [sku, setSku] = useState('');
  const [color, setColor] = useState('');
  const [size, setSize] = useState('');
  const [attributeValues, setAttributeValues] = useState<Record<string, string>>(
    {},
  );
  const [label, setLabel] = useState('');
  const [priceOverrideInput, setPriceOverrideInput] = useState('');
  const [stockInput, setStockInput] = useState('0');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [stockDrafts, setStockDrafts] = useState<Record<string, string>>({});

  function resetVariantForm() {
    setEditingVariantId(null);
    setSku('');
    setColor('');
    setSize('');
    setAttributeValues({});
    setLabel('');
    setPriceOverrideInput('');
    setStockInput('0');
    setFieldErrors({});
  }

  function startEditVariant(variant: AdminProductVariant) {
    setEditingVariantId(variant.id);
    setSku(variant.sku);
    setColor(variant.color ?? '');
    setSize(variant.size ?? '');
    if (hasCustomAxes) {
      const nextAttrs: Record<string, string> = {};
      for (const axis of configuredAxes) {
        nextAttrs[axis] = getVariantAxisValue(variant, axis) ?? '';
      }
      setAttributeValues(nextAttrs);
    } else {
      setAttributeValues({});
    }
    setLabel(variant.label);
    setPriceOverrideInput(
      variant.priceOverride != null ? String(variant.priceOverride) : '',
    );
    setStockInput(String(variant.stock));
    setFieldErrors({});
  }

  async function handleVariantSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});

    const cleanedStock = stockInput.replace(/[^\d]/g, '');
    const numericStock = trackInventory
      ? cleanedStock
        ? Number.parseInt(cleanedStock, 10)
        : Number.NaN
      : cleanedStock
        ? Number.parseInt(cleanedStock, 10)
        : 0;
    const cleanedPrice = priceOverrideInput.replace(/[^\d]/g, '');
    const numericPriceOverride = cleanedPrice
      ? Number.parseInt(cleanedPrice, 10)
      : null;

    const cleanedAttributes: Record<string, string> = {};
    if (hasCustomAxes) {
      for (const axis of configuredAxes) {
        const val = (attributeValues[axis] ?? '').trim();
        if (val) cleanedAttributes[axis] = val;
      }
    }

    const parsed = variantFormSchema.safeParse({
      sku,
      color: hasCustomAxes ? '' : color,
      size: hasCustomAxes ? '' : size,
      attributes: hasCustomAxes ? cleanedAttributes : undefined,
      label,
      priceOverride: numericPriceOverride,
      stock: numericStock,
    });

    if (!parsed.success) {
      setFieldErrors(mapZodFieldErrors(parsed.error));
      return;
    }

    const ok = await onSaveVariant(product.id, parsed.data, editingVariantId);
    if (ok) {
      resetVariantForm();
    }
  }

  async function handleQuickStockSave(variant: AdminProductVariant) {
    const raw = stockDrafts[variant.id];
    if (raw === undefined) return;
    const parsed = Number.parseInt(raw.replace(/[^\d]/g, ''), 10);
    if (Number.isNaN(parsed) || parsed < 0) return;
    await onUpdateStock(product.id, variant.id, parsed);
    setStockDrafts((prev) => {
      const next = { ...prev };
      delete next[variant.id];
      return next;
    });
  }

  const totalActiveStock = getActiveProductStock(product);

  return (
    <Card elevation="low" padding={5} width="100%">
      <div className="space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-[10px] tracking-[0.18em] text-zinc-400 uppercase">
              SKU & Stock
            </p>
            <h2 className="mt-0.5 truncate text-base font-semibold text-zinc-950">
              {trackInventory ? 'Variantes e inventario' : 'Variantes'}
            </h2>
            <p className="truncate text-xs text-zinc-500">
              {trackInventory
                ? `${product.name} · ${totalActiveStock} uds. disponibles`
                : `${product.name} · Sin control de inventario (por estado Activa/Inactiva)`}
            </p>
          </div>

          <Button
            label="Cerrar panel de variantes"
            variant="ghost"
            size="sm"
            icon={<X className="h-4 w-4" />}
            isIconOnly
            onClick={onClose}
          />
        </div>

        <Divider />

        {/* Formulario agregar / editar variante */}
        <form onSubmit={handleVariantSubmit} className="space-y-4" noValidate>
          <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
            {editingVariantId ? 'Editar variante' : 'Agregar nueva variante'}
          </p>

          <div
            className={`grid gap-3 ${trackInventory ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}
          >
            <FormField
              label="SKU único"
              name="sku"
              value={sku}
              onChange={(val) => setSku(val.toUpperCase())}
              error={fieldErrors.sku}
              placeholder="Ej. CAM-NEG-M"
            />
            {trackInventory ? (
              <FormField
                label="Stock inicial"
                name="stock"
                inputMode="numeric"
                value={stockInput}
                onChange={(val) => setStockInput(val.replace(/[^\d]/g, ''))}
                error={fieldErrors.stock}
                placeholder="0"
              />
            ) : null}
            <FormField
              label="Precio propio (COP)"
              name="priceOverride"
              isOptional
              inputMode="numeric"
              value={priceOverrideInput}
              onChange={(val) => setPriceOverrideInput(val.replace(/[^\d]/g, ''))}
              error={fieldErrors.priceOverride}
              placeholder={`Vacío = ${formatCOP(product.basePrice)}`}
            />
          </div>

          {hasCustomAxes ? (
            <div className="grid gap-3 sm:grid-cols-3">
              {configuredAxes.map((axis) => (
                <FormField
                  key={axis}
                  label={axis}
                  name={`attr-${axis}`}
                  value={attributeValues[axis] ?? ''}
                  onChange={(val) =>
                    setAttributeValues((prev) => ({ ...prev, [axis]: val }))
                  }
                  placeholder={`Valor para ${axis}`}
                />
              ))}
              <FormField
                label="Etiqueta visible"
                name="label"
                isOptional
                value={label}
                onChange={setLabel}
                error={fieldErrors.label}
                placeholder={`Auto: ${configuredAxes.join(' / ')}`}
              />
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-3">
              <FormField
                label="Color"
                name="color"
                isOptional
                value={color}
                onChange={setColor}
                error={fieldErrors.color}
                placeholder="Ej. Negro"
              />
              <FormField
                label="Talla"
                name="size"
                isOptional
                value={size}
                onChange={setSize}
                error={fieldErrors.size}
                placeholder="Ej. M"
              />
              <FormField
                label="Etiqueta visible"
                name="label"
                isOptional
                value={label}
                onChange={setLabel}
                error={fieldErrors.label}
                placeholder="Auto: Color / Talla"
              />
            </div>
          )}

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              type="submit"
              label={editingVariantId ? 'Guardar variante' : 'Agregar variante'}
              variant="primary"
              size="md"
              width="100%"
              isLoading={isSavingVariant}
            />
            {editingVariantId ? (
              <Button
                type="button"
                label="Cancelar"
                variant="secondary"
                size="md"
                onClick={resetVariantForm}
              />
            ) : null}
          </div>
        </form>

        <Divider />

        {/* Lista de variantes con ajuste rápido de inventario */}
        {product.variants.length === 0 ? (
          <p className="py-4 text-center text-sm text-zinc-500">
            Este producto aún no tiene variantes. Agrega al menos una con SKU y stock.
          </p>
        ) : (
          <div className="divide-y divide-zinc-200">
            {product.variants.map((variant) => {
              const isBusy = busyVariantId === variant.id;
              const draft = stockDrafts[variant.id];
              const currentInput = draft ?? String(variant.stock);
              const hasDraftChanged =
                draft !== undefined && draft !== String(variant.stock);
              const hasOrders = variant._count.orderItems > 0;

              const stockBadgeTone: StatusTagTone =
                variant.stock === 0
                  ? 'danger'
                  : variant.stock <= 5
                    ? 'emphasis'
                    : 'neutral';

              return (
                <div
                  key={variant.id}
                  className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-semibold text-zinc-950">
                        {variant.label}
                      </p>
                      <StatusTag
                        label={variant.isActive ? 'Activa' : 'Inactiva'}
                        tone={variant.isActive ? 'solid' : 'subtle'}
                        showIndicator
                      />
                      {trackInventory ? (
                        <StatusTag
                          label={`${variant.stock} uds.`}
                          tone={stockBadgeTone}
                          showIndicator
                        />
                      ) : null}
                      {variant.priceOverride != null ? (
                        <StatusTag
                          label={formatCOP(variant.priceOverride)}
                          tone="emphasis"
                        />
                      ) : null}
                    </div>
                    <p className="font-mono text-xs text-zinc-500">
                      SKU: {variant.sku}
                      {Object.entries(getVariantAttributeMap(variant)).map(
                        ([attrKey, attrVal]) => ` · ${attrKey}: ${attrVal}`,
                      )}
                      {variant.priceOverride == null
                        ? ` · Hereda ${formatCOP(product.basePrice)}`
                        : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Ajuste rápido de inventario (solo cuando trackInventory está activo) */}
                    {trackInventory ? (
                      <div className="flex items-center gap-1">
                        <Button
                          label="Restar 1 al stock"
                          variant="secondary"
                          size="sm"
                          icon={<Minus className="h-3.5 w-3.5" />}
                          isIconOnly
                          isDisabled={isBusy || variant.stock <= 0}
                          onClick={() =>
                            onUpdateStock(
                              product.id,
                              variant.id,
                              Math.max(0, variant.stock - 1),
                            )
                          }
                        />
                        <div className="w-16">
                          <TextInput
                            label={`Stock de ${variant.sku}`}
                            isLabelHidden
                            size="sm"
                            width="100%"
                            inputMode="numeric"
                            value={currentInput}
                            onChange={(val) =>
                              setStockDrafts((prev) => ({
                                ...prev,
                                [variant.id]: val.replace(/[^\d]/g, ''),
                              }))
                            }
                          />
                        </div>
                        <Button
                          label="Sumar 1 al stock"
                          variant="secondary"
                          size="sm"
                          icon={<Plus className="h-3.5 w-3.5" />}
                          isIconOnly
                          isDisabled={isBusy}
                          onClick={() =>
                            onUpdateStock(product.id, variant.id, variant.stock + 1)
                          }
                        />
                        {hasDraftChanged ? (
                          <Button
                            label="Guardar stock"
                            variant="primary"
                            size="sm"
                            icon={<Check className="h-3.5 w-3.5" />}
                            isIconOnly
                            isLoading={isBusy}
                            onClick={() => handleQuickStockSave(variant)}
                          />
                        ) : null}
                      </div>
                    ) : null}

                    <Button
                      label="Editar variante"
                      variant="ghost"
                      size="sm"
                      icon={<Pencil className="h-3.5 w-3.5" />}
                      isIconOnly
                      onClick={() => startEditVariant(variant)}
                    />
                    <Button
                      label={variant.isActive ? 'Desactivar' : 'Activar'}
                      variant={variant.isActive ? 'secondary' : 'primary'}
                      size="sm"
                      isLoading={isBusy}
                      onClick={() => onToggleVariantStatus(product.id, variant)}
                    />
                    <Button
                      label="Eliminar variante"
                      variant="destructive"
                      size="sm"
                      icon={<Trash2 className="h-3.5 w-3.5" />}
                      isIconOnly
                      tooltip={
                        hasOrders
                          ? 'No puedes eliminar variantes con pedidos asociados. Desactívala en su lugar.'
                          : 'Eliminar variante'
                      }
                      isDisabled={isBusy}
                      onClick={() => onDeleteVariant(product.id, variant)}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Card>
  );
}

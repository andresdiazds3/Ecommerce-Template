import { Button, Divider, Selector, TextArea, TextInput } from '@astryxdesign/core';
import { Plus, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { AdminCategoryItem } from '@/features/admin/categories/dto/adminCategories.dto';
import {
  productFormSchema,
  type AdminProductItem,
  type ProductFormValues,
} from '@/features/admin/products/dto/adminProducts.dto';
import { FormField } from '@/shared/components/ui/FormField';
import { mapZodFieldErrors } from '@/shared/utils/zodErrors';

interface ProductFormCardProps {
  categories: AdminCategoryItem[];
  enableCategories: boolean;
  editingProduct: AdminProductItem | null;
  isSaving: boolean;
  onSubmit: (values: ProductFormValues, editingId: string | null) => Promise<boolean>;
  onCancel: () => void;
}

/**
 * Formulario de creación y edición de productos en COP (HU-07).
 * Diseñado para mostrarse dentro de un Astryx `Dialog` y liberar el 100% del ancho al listado.
 */
const SUGGESTED_AXES = ['Color', 'Talla', 'Gramaje', 'Sabor', 'Tamaño'];
const MAX_VARIANT_AXES = 3;

export function ProductFormCard({
  categories,
  enableCategories,
  editingProduct,
  isSaving,
  onSubmit,
  onCancel,
}: ProductFormCardProps) {
  const [categoryId, setCategoryId] = useState(
    editingProduct?.categoryId ??
      (enableCategories ? (categories.find((c) => c.isActive)?.id ?? '') : ''),
  );
  const [name, setName] = useState(editingProduct?.name ?? '');
  const [basePriceInput, setBasePriceInput] = useState(
    editingProduct ? String(editingProduct.basePrice) : '',
  );
  const [description, setDescription] = useState(editingProduct?.description ?? '');
  const [variantAxes, setVariantAxes] = useState<string[]>(
    editingProduct?.variantAxes ?? [],
  );
  const [axisInput, setAxisInput] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  function addAxis(rawName: string) {
    const cleaned = rawName.trim();
    if (!cleaned || variantAxes.length >= MAX_VARIANT_AXES) return;
    const exists = variantAxes.some(
      (existing) => existing.toLowerCase() === cleaned.toLowerCase(),
    );
    if (exists) {
      setAxisInput('');
      return;
    }
    setVariantAxes((prev) => [...prev, cleaned]);
    setAxisInput('');
  }

  function removeAxis(axisToRemove: string) {
    setVariantAxes((prev) => prev.filter((item) => item !== axisToRemove));
  }

  const categoryOptions = categories.map((category) => ({
    value: category.id,
    label: category.isActive ? category.name : `${category.name} (Inactiva)`,
  }));

  async function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});

    const cleanedPrice = basePriceInput.replace(/[^\d]/g, '');
    const numericPrice = cleanedPrice ? Number.parseInt(cleanedPrice, 10) : Number.NaN;

    if (enableCategories && !categoryId) {
      setFieldErrors({ categoryId: 'Debes seleccionar una categoría válida' });
      return;
    }

    const parsed = productFormSchema.safeParse({
      ...(enableCategories ? { categoryId } : {}),
      name,
      description,
      basePrice: numericPrice,
      variantAxes,
    });

    if (!parsed.success) {
      setFieldErrors(mapZodFieldErrors(parsed.error));
      return;
    }

    const ok = await onSubmit(parsed.data, editingProduct?.id ?? null);
    if (ok && !editingProduct) {
      setName('');
      setBasePriceInput('');
      setDescription('');
      setVariantAxes([]);
      setAxisInput('');
      setFieldErrors({});
    }
  }

  return (
    <div className="max-h-[calc(88dvh-2.5rem)] space-y-5 overflow-y-auto pr-1">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-[10px] tracking-[0.18em] text-zinc-400 uppercase">
            Catálogo
          </p>
          <h2 className="mt-0.5 text-base font-semibold text-zinc-950">
            {editingProduct ? 'Editar producto' : 'Nuevo producto'}
          </h2>
          <p className="text-xs text-zinc-500">
            Precio base en COP; el slug se genera automáticamente
          </p>
        </div>

        <Button
          label="Cerrar ventana"
          variant="ghost"
          size="sm"
          icon={<X className="h-4 w-4" />}
          isIconOnly
          onClick={onCancel}
        />
      </div>

      <Divider />

      <form onSubmit={handleFormSubmit} className="space-y-4" noValidate>
        {enableCategories ? (
          <Selector
            label="Categoría"
            htmlName="categoryId"
            options={categoryOptions}
            value={categoryId || undefined}
            onChange={(value) => setCategoryId(value)}
            placeholder="Selecciona una categoría..."
            emptyText="No hay categorías disponibles"
            size="lg"
            width="100%"
            status={
              fieldErrors.categoryId
                ? { type: 'error', message: fieldErrors.categoryId }
                : undefined
            }
          />
        ) : null}

        <FormField
          label="Nombre del producto"
          name="name"
          value={name}
          onChange={setName}
          error={fieldErrors.name}
          placeholder="Ej. Camiseta Esencial Algodón"
        />

        <FormField
          label="Precio base (COP)"
          name="basePrice"
          inputMode="numeric"
          value={basePriceInput}
          onChange={(val) => setBasePriceInput(val.replace(/[^\d]/g, ''))}
          error={fieldErrors.basePrice}
          placeholder="Ej. 85000"
        />

        <TextArea
          label="Descripción"
          htmlName="description"
          isOptional
          rows={3}
          size="md"
          width="100%"
          value={description}
          onChange={(val) => setDescription(val)}
          placeholder="Materiales, corte, cuidados o detalles clave del producto"
          status={
            fieldErrors.description
              ? { type: 'error', message: fieldErrors.description }
              : undefined
          }
        />

        {/* Atributos que diferencian las variantes (ej. Gramaje, Color, Talla, Sabor) */}
        <div className="space-y-2.5 rounded-[4px] border border-zinc-200 bg-zinc-50/70 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-zinc-950">
                Atributos de variantes (opcional)
              </p>
              <p className="text-[11px] text-zinc-500">
                Define qué diferencia tus variantes (máx. {MAX_VARIANT_AXES}): ej. Gramaje, Color, Talla o Sabor.
              </p>
            </div>
            <span className="font-mono text-[10px] text-zinc-500">
              {variantAxes.length}/{MAX_VARIANT_AXES}
            </span>
          </div>

          {variantAxes.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {variantAxes.map((axis) => (
                <span
                  key={axis}
                  className="inline-flex items-center gap-1.5 rounded-[3px] border border-zinc-950 bg-zinc-950 px-2.5 py-1 text-xs font-medium text-white"
                >
                  <span>{axis}</span>
                  <button
                    type="button"
                    aria-label={`Quitar atributo ${axis}`}
                    onClick={() => removeAxis(axis)}
                    className="text-zinc-300 transition-colors hover:text-white"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          ) : null}

          {variantAxes.length < MAX_VARIANT_AXES ? (
            <>
              <div className="flex items-center gap-2">
                <div className="flex-1">
                  <TextInput
                    label="Nuevo atributo"
                    isLabelHidden
                    size="sm"
                    width="100%"
                    value={axisInput}
                    onChange={setAxisInput}
                    placeholder="Ej. Gramaje, Molienda, Material..."
                  />
                </div>
                <Button
                  type="button"
                  label="Añadir"
                  variant="secondary"
                  size="sm"
                  icon={<Plus className="h-3.5 w-3.5" />}
                  isDisabled={!axisInput.trim()}
                  onClick={() => addAxis(axisInput)}
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-medium tracking-wider text-zinc-400 uppercase">
                  Sugeridos:
                </span>
                {SUGGESTED_AXES.filter(
                  (suggested) =>
                    !variantAxes.some(
                      (existing) =>
                        existing.toLowerCase() === suggested.toLowerCase(),
                    ),
                ).map((suggested) => (
                  <button
                    key={suggested}
                    type="button"
                    onClick={() => addAxis(suggested)}
                    className="rounded-[3px] border border-zinc-300 bg-white px-2 py-0.5 text-[11px] text-zinc-700 transition-colors hover:border-zinc-950 hover:text-zinc-950"
                  >
                    + {suggested}
                  </button>
                ))}
              </div>
            </>
          ) : null}
        </div>

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            label="Cancelar"
            variant="secondary"
            size="md"
            onClick={onCancel}
          />
          <Button
            type="submit"
            label={editingProduct ? 'Guardar cambios' : 'Crear producto'}
            variant="primary"
            size="md"
            isLoading={isSaving}
            isDisabled={enableCategories && categories.length === 0}
          />
        </div>
      </form>
    </div>
  );
}

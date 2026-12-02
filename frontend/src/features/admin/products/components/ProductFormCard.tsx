import { Button, Divider, Selector, TextArea } from '@astryxdesign/core';
import { PackagePlus, X } from 'lucide-react';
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
  editingProduct: AdminProductItem | null;
  isSaving: boolean;
  onSubmit: (values: ProductFormValues, editingId: string | null) => Promise<boolean>;
  onCancel: () => void;
}

/**
 * Formulario de creación y edición de productos en COP (HU-07).
 * Diseñado para mostrarse dentro de un Astryx `Dialog` y liberar el 100% del ancho al listado.
 */
export function ProductFormCard({
  categories,
  editingProduct,
  isSaving,
  onSubmit,
  onCancel,
}: ProductFormCardProps) {
  const [categoryId, setCategoryId] = useState(
    editingProduct?.categoryId ?? categories.find((c) => c.isActive)?.id ?? '',
  );
  const [name, setName] = useState(editingProduct?.name ?? '');
  const [basePriceInput, setBasePriceInput] = useState(
    editingProduct ? String(editingProduct.basePrice) : '',
  );
  const [description, setDescription] = useState(editingProduct?.description ?? '');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const categoryOptions = categories.map((category) => ({
    value: category.id,
    label: category.isActive ? category.name : `${category.name} (Inactiva)`,
  }));

  async function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});

    const cleanedPrice = basePriceInput.replace(/[^\d]/g, '');
    const numericPrice = cleanedPrice ? Number.parseInt(cleanedPrice, 10) : Number.NaN;

    const parsed = productFormSchema.safeParse({
      categoryId,
      name,
      description,
      basePrice: numericPrice,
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
      setFieldErrors({});
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-black text-white">
            <PackagePlus className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-zinc-950">
              {editingProduct ? 'Editar producto' : 'Nuevo producto'}
            </h2>
            <p className="text-xs text-zinc-500">
              Precio base en COP; el slug se genera automáticamente
            </p>
          </div>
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
            isDisabled={categories.length === 0}
          />
        </div>
      </form>
    </div>
  );
}

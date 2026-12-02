import { Button, Card, Divider, Selector, TextArea } from '@astryxdesign/core';
import { PackagePlus } from 'lucide-react';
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
  onCancelEdit: () => void;
}

/**
 * Formulario de creación y edición de productos en COP (HU-07).
 * Usa `key={editingProduct?.id ?? 'new'}` en el padre para reiniciar estado limpiamente.
 */
export function ProductFormCard({
  categories,
  editingProduct,
  isSaving,
  onSubmit,
  onCancelEdit,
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
    <Card elevation="low" padding={5} width="100%">
      <div className="space-y-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-black text-white">
            <PackagePlus className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-zinc-950">
              {editingProduct ? 'Editar producto' : 'Nuevo producto'}
            </h2>
            <p className="text-xs text-zinc-500">
              Precio entero en COP; el slug se genera automáticamente
            </p>
          </div>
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

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              type="submit"
              label={editingProduct ? 'Guardar cambios' : 'Crear producto'}
              variant="primary"
              size="lg"
              width="100%"
              isLoading={isSaving}
              isDisabled={categories.length === 0}
            />
            {editingProduct ? (
              <Button
                type="button"
                label="Cancelar"
                variant="secondary"
                size="lg"
                onClick={onCancelEdit}
              />
            ) : null}
          </div>
        </form>
      </div>
    </Card>
  );
}

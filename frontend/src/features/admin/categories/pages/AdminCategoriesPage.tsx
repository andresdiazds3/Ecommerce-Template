import { Badge, Button, Card, Divider } from '@astryxdesign/core';
import { FolderPlus, Pencil, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { adminCategoriesApi } from '@/features/admin/categories/api/adminCategories.api';
import {
  categoryFormSchema,
  type AdminCategoryItem,
} from '@/features/admin/categories/dto/adminCategories.dto';
import { extractApiErrorMessage } from '@/features/auth/api/auth.api';
import { AlertBanner } from '@/shared/components/ui/AlertBanner';
import { FormField } from '@/shared/components/ui/FormField';
import { mapZodFieldErrors } from '@/shared/utils/zodErrors';

/**
 * CRUD administrativo de categorías (HU-06 / RF-17).
 * Genera slugs únicos en backend, protege contra borrado con productos asociados
 * y ofrece desactivación limpia.
 */
export function AdminCategoriesPage() {
  const [categories, setCategories] = useState<AdminCategoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    variant: 'error' | 'success';
    text: string;
  } | null>(null);

  // Formulario de creación / edición
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    adminCategoriesApi
      .list()
      .then((list) => {
        if (active) setCategories(list);
      })
      .catch((error) => {
        if (active) setLoadError(extractApiErrorMessage(error));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  function resetForm() {
    setEditingId(null);
    setName('');
    setDescription('');
    setFieldErrors({});
  }

  function startEdit(category: AdminCategoryItem) {
    setEditingId(category.id);
    setName(category.name);
    setDescription(category.description ?? '');
    setFieldErrors({});
    setFeedback(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});
    setFeedback(null);

    const parsed = categoryFormSchema.safeParse({ name, description });
    if (!parsed.success) {
      setFieldErrors(mapZodFieldErrors(parsed.error));
      return;
    }

    setIsSaving(true);
    try {
      if (editingId) {
        const updated = await adminCategoriesApi.update(editingId, parsed.data);
        setCategories((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item)),
        );
        setFeedback({
          variant: 'success',
          text: `Categoría "${updated.name}" actualizada (/${updated.slug}).`,
        });
      } else {
        const created = await adminCategoriesApi.create(parsed.data);
        setCategories((prev) => [...prev, created]);
        setFeedback({
          variant: 'success',
          text: `Categoría "${created.name}" creada (/${created.slug}).`,
        });
      }
      resetForm();
    } catch (error) {
      setFeedback({ variant: 'error', text: extractApiErrorMessage(error) });
    } finally {
      setIsSaving(false);
    }
  }

  async function handleToggleStatus(category: AdminCategoryItem) {
    setFeedback(null);
    setBusyId(category.id);
    try {
      const updated = await adminCategoriesApi.updateStatus(
        category.id,
        !category.isActive,
      );
      setCategories((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      setFeedback({
        variant: 'success',
        text: updated.isActive
          ? `Categoría "${updated.name}" activada en tienda.`
          : `Categoría "${updated.name}" ocultada de la tienda.`,
      });
    } catch (error) {
      setFeedback({ variant: 'error', text: extractApiErrorMessage(error) });
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(category: AdminCategoryItem) {
    setFeedback(null);

    if (category._count.products > 0) {
      setFeedback({
        variant: 'error',
        text: `No puedes eliminar la categoría "${category.name}" porque tiene ${category._count.products} producto(s) asociado(s). Desactívala en su lugar.`,
      });
      return;
    }

    setBusyId(category.id);
    try {
      const res = await adminCategoriesApi.remove(category.id);
      setCategories((prev) => prev.filter((item) => item.id !== category.id));
      if (editingId === category.id) resetForm();
      setFeedback({ variant: 'success', text: res.message });
    } catch (error) {
      setFeedback({ variant: 'error', text: extractApiErrorMessage(error) });
    } finally {
      setBusyId(null);
    }
  }

  const activeCount = categories.filter((c) => c.isActive).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-950">
            Categorías
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            Organiza la navegación del catálogo público. Los cambios se reflejan de inmediato en la tienda.
          </p>
        </div>
        <Badge
          label={`${activeCount} activa${activeCount === 1 ? '' : 's'}`}
          variant="neutral"
        />
      </div>

      {feedback ? (
        <AlertBanner variant={feedback.variant} message={feedback.text} />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Formulario crear / editar */}
        <div className="lg:col-span-5">
          <Card elevation="low" padding={5} width="100%">
            <div className="space-y-5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-black text-white">
                  <FolderPlus className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-zinc-950">
                    {editingId ? 'Editar categoría' : 'Nueva categoría'}
                  </h2>
                  <p className="text-xs text-zinc-500">
                    El slug URL se genera automáticamente
                  </p>
                </div>
              </div>

              <Divider />

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <FormField
                  label="Nombre"
                  name="name"
                  value={name}
                  onChange={setName}
                  error={fieldErrors.name}
                  placeholder="Ej. Buzos & Hoodies"
                />
                <FormField
                  label="Descripción"
                  name="description"
                  isOptional
                  value={description}
                  onChange={setDescription}
                  error={fieldErrors.description}
                  placeholder="Descripción breve para la categoría"
                />

                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button
                    type="submit"
                    label={editingId ? 'Guardar cambios' : 'Crear categoría'}
                    variant="primary"
                    size="lg"
                    width="100%"
                    isLoading={isSaving}
                  />
                  {editingId ? (
                    <Button
                      type="button"
                      label="Cancelar"
                      variant="secondary"
                      size="lg"
                      onClick={resetForm}
                    />
                  ) : null}
                </div>
              </form>
            </div>
          </Card>
        </div>

        {/* Listado de categorías */}
        <div className="lg:col-span-7">
          <Card elevation="low" padding={5} width="100%">
            <div className="space-y-4">
              <h2 className="text-base font-semibold text-zinc-950">
                Categorías configuradas
              </h2>

              {loadError ? <AlertBanner variant="error" message={loadError} /> : null}

              {isLoading ? (
                <p className="py-8 text-center text-sm text-zinc-500">
                  Cargando categorías...
                </p>
              ) : categories.length === 0 ? (
                <p className="py-8 text-center text-sm text-zinc-500">
                  Aún no hay categorías creadas.
                </p>
              ) : (
                <div className="divide-y divide-zinc-200">
                  {categories.map((category) => {
                    const hasProducts = category._count.products > 0;
                    const isBusy = busyId === category.id;

                    return (
                      <div
                        key={category.id}
                        className="flex flex-col gap-3 py-4 first:pt-1 last:pb-1 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate text-sm font-semibold text-zinc-950">
                              {category.name}
                            </p>
                            <Badge
                              label={category.isActive ? 'Activa' : 'Inactiva'}
                              variant={category.isActive ? 'success' : 'error'}
                            />
                            <Badge
                              label={`${category._count.products} prod.`}
                              variant="neutral"
                            />
                          </div>
                          <p className="font-mono text-xs text-zinc-500">
                            /{category.slug}
                          </p>
                          {category.description ? (
                            <p className="text-xs text-zinc-600">
                              {category.description}
                            </p>
                          ) : null}
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          <Button
                            label="Editar"
                            variant="ghost"
                            size="sm"
                            icon={<Pencil className="h-3.5 w-3.5" />}
                            isIconOnly
                            onClick={() => startEdit(category)}
                          />
                          <Button
                            label={category.isActive ? 'Desactivar' : 'Activar'}
                            variant={category.isActive ? 'secondary' : 'primary'}
                            size="sm"
                            isLoading={isBusy}
                            onClick={() => handleToggleStatus(category)}
                          />
                          <Button
                            label="Eliminar"
                            variant="destructive"
                            size="sm"
                            icon={<Trash2 className="h-3.5 w-3.5" />}
                            isIconOnly
                            tooltip={
                              hasProducts
                                ? 'No puedes eliminar categorías con productos asociados. Desactívala en su lugar.'
                                : 'Eliminar categoría'
                            }
                            isDisabled={isBusy}
                            onClick={() => handleDelete(category)}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

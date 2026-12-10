import {
  Button,
  Card,
  Dialog,
  Divider,
  Pagination,
  Selector,
  TextArea,
  TextInput,
} from '@astryxdesign/core';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { adminCategoriesApi } from '@/features/admin/categories/api/adminCategories.api';
import {
  categoryFormSchema,
  type AdminCategoryItem,
} from '@/features/admin/categories/dto/adminCategories.dto';
import { useStoreSettingsStore } from '@/features/admin/settings/store/storeSettings.store';
import { extractApiErrorMessage } from '@/features/auth/api/auth.api';
import { AlertBanner } from '@/shared/components/ui/AlertBanner';
import { StatusTag } from '@/shared/components/ui/StatusTag';
import { formatCancelledCheckoutsNotice } from '@/shared/utils/adminFeedback';
import { FormField } from '@/shared/components/ui/FormField';
import { mapZodFieldErrors } from '@/shared/utils/zodErrors';

const STATUS_FILTER_OPTIONS = [
  { value: 'all', label: 'Todos los estados' },
  { value: 'active', label: 'Solo activas' },
  { value: 'inactive', label: 'Solo inactivas' },
  { value: 'withProducts', label: 'Con productos' },
  { value: 'empty', label: 'Sin productos' },
];

type ActiveModal =
  | { type: 'form'; category: AdminCategoryItem | null }
  | { type: 'delete'; category: AdminCategoryItem }
  | null;

/**
 * CRUD administrativo de categorías (HU-06 / RF-17) en formato de filas a ancho completo,
 * con buscador, filtros, modales emergentes (crear/editar/eliminar) y paginación Astryx.
 */
export function AdminCategoriesPage() {
  const navigate = useNavigate();
  const enableCategories = useStoreSettingsStore(
    (state) => state.enableCategories,
  );
  const [categories, setCategories] = useState<AdminCategoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    variant: 'error' | 'success';
    text: string;
  } | null>(null);

  // Filtros y paginación
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modales emergentes y formulario
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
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

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return categories.filter((category) => {
      if (statusFilter === 'active' && !category.isActive) return false;
      if (statusFilter === 'inactive' && category.isActive) return false;
      if (statusFilter === 'withProducts' && category._count.products === 0) {
        return false;
      }
      if (statusFilter === 'empty' && category._count.products > 0) {
        return false;
      }

      if (!q) return true;
      return (
        category.name.toLowerCase().includes(q) ||
        category.slug.toLowerCase().includes(q) ||
        (category.description?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [categories, searchQuery, statusFilter]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredCategories.length / pageSize),
  );
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const paginatedCategories = filteredCategories.slice(
    startIndex,
    startIndex + pageSize,
  );

  function openCreateModal() {
    setName('');
    setDescription('');
    setFieldErrors({});
    setFeedback(null);
    setActiveModal({ type: 'form', category: null });
  }

  function openEditModal(category: AdminCategoryItem) {
    setName(category.name);
    setDescription(category.description ?? '');
    setFieldErrors({});
    setFeedback(null);
    setActiveModal({ type: 'form', category });
  }

  function requestDelete(category: AdminCategoryItem) {
    setFeedback(null);
    if (category._count.products > 0) {
      setFeedback({
        variant: 'error',
        text: `No puedes eliminar la categoría "${category.name}" porque tiene ${category._count.products} producto(s) asociado(s). Desactívala en su lugar.`,
      });
      return;
    }
    setActiveModal({ type: 'delete', category });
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

    const editingCategory =
      activeModal?.type === 'form' ? activeModal.category : null;

    setIsSaving(true);
    try {
      if (editingCategory) {
        const updated = await adminCategoriesApi.update(
          editingCategory.id,
          parsed.data,
        );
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
        setPage(1);
        setFeedback({
          variant: 'success',
          text: `Categoría "${created.name}" creada (/${created.slug}).`,
        });
      }
      setActiveModal(null);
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
      const cancelledSuffix = updated.isActive
        ? ''
        : formatCancelledCheckoutsNotice(updated.cancelledPendingCheckouts);
      setFeedback({
        variant: 'success',
        text: updated.isActive
          ? `Categoría "${updated.name}" activada en tienda.`
          : `Categoría "${updated.name}" ocultada de la tienda.${cancelledSuffix}`,
      });
    } catch (error) {
      setFeedback({ variant: 'error', text: extractApiErrorMessage(error) });
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmDelete(category: AdminCategoryItem) {
    setFeedback(null);
    setBusyId(category.id);
    try {
      const res = await adminCategoriesApi.remove(category.id);
      setCategories((prev) => prev.filter((item) => item.id !== category.id));
      setActiveModal(null);
      setFeedback({ variant: 'success', text: res.message });
    } catch (error) {
      setFeedback({ variant: 'error', text: extractApiErrorMessage(error) });
    } finally {
      setBusyId(null);
    }
  }

  const activeCount = categories.filter((c) => c.isActive).length;
  const rangeStart = filteredCategories.length === 0 ? 0 : startIndex + 1;
  const rangeEnd = Math.min(startIndex + pageSize, filteredCategories.length);

  return (
    <div className="space-y-6">
      {/* Encabezado + métricas + CTA */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-950">
            Categorías
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            Organiza la navegación del catálogo público. Los cambios se reflejan de inmediato en la tienda.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <StatusTag
            label={`${activeCount} activa${activeCount === 1 ? '' : 's'}`}
            tone="solid"
            showIndicator
          />
          <StatusTag label={`${categories.length} total`} tone="neutral" />
          <Button
            label="Nueva categoría"
            variant="primary"
            size="md"
            icon={<Plus className="h-4 w-4" />}
            onClick={openCreateModal}
          />
        </div>
      </div>

      {!enableCategories ? (
        <div className="flex flex-col items-start justify-between gap-3 rounded-[4px] border border-zinc-900 bg-zinc-50 px-4 py-3.5 sm:flex-row sm:items-center">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-zinc-950">
              Las categorías están desactivadas en la tienda
            </p>
            <p className="text-xs text-zinc-600">
              Tus categorías existentes se conservan intactas pero no se muestran al público. Puedes reactivarlas en cualquier momento desde Configuración.
            </p>
          </div>
          <Button
            label="Ir a Configuración"
            variant="secondary"
            size="sm"
            onClick={() => navigate('/admin/configuracion')}
          />
        </div>
      ) : null}

      {feedback ? (
        <AlertBanner variant={feedback.variant} message={feedback.text} />
      ) : null}

      {/* Barra de búsqueda y filtros */}
      <Card elevation="low" padding={4} width="100%">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-8">
            <TextInput
              label="Buscar por nombre, slug o descripción"
              size="md"
              width="100%"
              startIcon={<Search className="h-4 w-4 text-zinc-400" />}
              value={searchQuery}
              onChange={(val) => {
                setSearchQuery(val);
                setPage(1);
              }}
              placeholder="Ej. Camisetas, accesorios..."
            />
          </div>
          <div className="md:col-span-4">
            <Selector
              label="Estado"
              size="md"
              width="100%"
              options={STATUS_FILTER_OPTIONS}
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val);
                setPage(1);
              }}
            />
          </div>
        </div>
      </Card>

      {/* Listado de categorías en filas a ancho completo */}
      <Card elevation="low" padding={0} width="100%">
        {loadError ? (
          <div className="p-4">
            <AlertBanner variant="error" message={loadError} />
          </div>
        ) : null}

        {isLoading ? (
          <p className="py-12 text-center text-sm text-zinc-500">
            Cargando categorías...
          </p>
        ) : paginatedCategories.length === 0 ? (
          <div className="space-y-3 py-12 text-center">
            <p className="text-sm text-zinc-500">
              {categories.length === 0
                ? 'Aún no hay categorías creadas.'
                : 'No se encontraron categorías con los filtros aplicados.'}
            </p>
            {categories.length === 0 ? (
              <Button
                label="Crear primera categoría"
                variant="primary"
                size="md"
                icon={<Plus className="h-4 w-4" />}
                onClick={openCreateModal}
              />
            ) : null}
          </div>
        ) : (
          <>
            <div className="divide-y divide-zinc-200">
              {paginatedCategories.map((category) => {
                const hasProducts = category._count.products > 0;
                const isBusy = busyId === category.id;

                return (
                  <div
                    key={category.id}
                    className="flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-zinc-50/60 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold text-zinc-950">
                          {category.name}
                        </p>
                        <StatusTag
                          label={category.isActive ? 'Activa' : 'Inactiva'}
                          tone={category.isActive ? 'solid' : 'subtle'}
                          showIndicator
                        />
                        <StatusTag
                          label={`${category._count.products} prod.`}
                          tone="neutral"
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
                        onClick={() => openEditModal(category)}
                      />
                      <Button
                        label={category.isActive ? 'Desactivar' : 'Activar'}
                        variant={category.isActive ? 'secondary' : 'primary'}
                        size="sm"
                        isLoading={isBusy}
                        onClick={() => handleToggleStatus(category)}
                      />
                      <Button
                        label="Eliminar categoría"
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
                        onClick={() => requestDelete(category)}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-col items-center justify-between gap-3 border-t border-zinc-200 px-4 py-3 sm:flex-row sm:px-5">
              <p className="text-xs text-zinc-500">
                Mostrando {rangeStart}–{rangeEnd} de {filteredCategories.length}{' '}
                categoría{filteredCategories.length === 1 ? '' : 's'}
              </p>

              <Pagination
                page={safePage}
                totalItems={filteredCategories.length}
                pageSize={pageSize}
                pageSizeOptions={[10, 20, 50]}
                onChange={(nextPage) => setPage(nextPage)}
                onPageSizeChange={(nextSize) => {
                  setPageSize(nextSize);
                  setPage(1);
                }}
                size="sm"
                label="Paginación de categorías"
              />
            </div>
          </>
        )}
      </Card>

      {/* Modal 1: Crear / Editar categoría */}
      <Dialog
        isOpen={activeModal?.type === 'form'}
        onOpenChange={(open) => {
          if (!open) setActiveModal(null);
        }}
        purpose="form"
        width={480}
        maxHeight="88dvh"
        padding={5}
      >
        {activeModal?.type === 'form' ? (
          <div className="max-h-[calc(88dvh-2.5rem)] space-y-5 overflow-y-auto pr-1">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-mono text-[10px] tracking-[0.18em] text-zinc-400 uppercase">
                  Catálogo
                </p>
                <h2 className="mt-0.5 text-base font-semibold text-zinc-950">
                  {activeModal.category
                    ? 'Editar categoría'
                    : 'Nueva categoría'}
                </h2>
                <p className="text-xs text-zinc-500">
                  El slug URL se genera automáticamente
                </p>
              </div>

              <Button
                label="Cerrar ventana"
                variant="ghost"
                size="sm"
                icon={<X className="h-4 w-4" />}
                isIconOnly
                onClick={() => setActiveModal(null)}
              />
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
              <TextArea
                label="Descripción"
                htmlName="description"
                isOptional
                rows={3}
                size="md"
                width="100%"
                value={description}
                onChange={(val) => setDescription(val)}
                placeholder="Descripción breve para la categoría"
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
                  onClick={() => setActiveModal(null)}
                />
                <Button
                  type="submit"
                  label={
                    activeModal.category ? 'Guardar cambios' : 'Crear categoría'
                  }
                  variant="primary"
                  size="md"
                  isLoading={isSaving}
                />
              </div>
            </form>
          </div>
        ) : null}
      </Dialog>

      {/* Modal 2: Confirmar eliminación */}
      <Dialog
        isOpen={activeModal?.type === 'delete'}
        onOpenChange={(open) => {
          if (!open) setActiveModal(null);
        }}
        purpose="info"
        width={440}
        maxHeight="88dvh"
        padding={5}
      >
        {activeModal?.type === 'delete' ? (
          <div className="max-h-[calc(88dvh-2.5rem)] space-y-4 overflow-y-auto pr-1">
            <div>
              <p className="font-mono text-[10px] tracking-[0.18em] text-zinc-400 uppercase">
                Confirmación
              </p>
              <h2 className="mt-0.5 text-base font-semibold text-zinc-950">
                Eliminar categoría
              </h2>
              <p className="text-xs text-zinc-500">
                Esta acción no se puede deshacer
              </p>
            </div>

            <Divider />

            <p className="text-sm text-zinc-700">
              ¿Seguro que deseas eliminar la categoría{' '}
              <span className="font-semibold text-zinc-950">
                {activeModal.category.name}
              </span>
              ?
            </p>

            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <Button
                label="Cancelar"
                variant="secondary"
                size="md"
                onClick={() => setActiveModal(null)}
              />
              <Button
                label="Eliminar definitivamente"
                variant="destructive"
                size="md"
                isLoading={busyId === activeModal.category.id}
                onClick={() => handleConfirmDelete(activeModal.category)}
              />
            </div>
          </div>
        ) : null}
      </Dialog>
    </div>
  );
}

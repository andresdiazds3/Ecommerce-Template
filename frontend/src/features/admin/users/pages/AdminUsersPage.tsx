import {
  Button,
  Card,
  Dialog,
  Divider,
  Pagination,
  Selector,
  TextInput,
} from '@astryxdesign/core';
import { Plus, Search, ShieldCheck, X } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { adminUsersApi } from '@/features/admin/users/api/adminUsers.api';
import {
  createAdminSchema,
  type AdminUserItem,
} from '@/features/admin/users/dto/adminUsers.dto';
import { extractApiErrorMessage } from '@/features/auth/api/auth.api';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { AlertBanner } from '@/shared/components/ui/AlertBanner';
import { FormField } from '@/shared/components/ui/FormField';
import { StatusTag } from '@/shared/components/ui/StatusTag';
import { mapZodFieldErrors } from '@/shared/utils/zodErrors';

const STATUS_FILTER_OPTIONS = [
  { value: 'all', label: 'Todos los estados' },
  { value: 'active', label: 'Solo activos' },
  { value: 'inactive', label: 'Solo inactivos' },
];

function getInitials(fullName: string): string {
  const [first, second] = fullName.trim().split(/\s+/).filter(Boolean);
  if (!first) return 'AD';
  if (!second) return first.slice(0, 2).toUpperCase();
  return `${first[0] ?? ''}${second[0] ?? ''}`.toUpperCase();
}

/**
 * Gestión exclusiva de cuentas ADMIN (HU-05 / RF-16) en filas a ancho completo,
 * con buscador, filtro de estado, modal emergente de creación y paginación Astryx.
 */
export function AdminUsersPage() {
  const currentUser = useAuthStore((state) => state.user);

  const [admins, setAdmins] = useState<AdminUserItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<{
    variant: 'error' | 'success';
    text: string;
  } | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Filtros y paginación
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modal de creación
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    let active = true;
    adminUsersApi
      .list()
      .then((list) => {
        if (active) setAdmins(list);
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

  const filteredAdmins = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return admins.filter((admin) => {
      if (statusFilter === 'active' && !admin.isActive) return false;
      if (statusFilter === 'inactive' && admin.isActive) return false;
      if (!q) return true;
      return (
        admin.fullName.toLowerCase().includes(q) ||
        admin.email.toLowerCase().includes(q) ||
        (admin.phone?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [admins, searchQuery, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredAdmins.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const paginatedAdmins = filteredAdmins.slice(
    startIndex,
    startIndex + pageSize,
  );

  function openCreateModal() {
    setFullName('');
    setEmail('');
    setPhone('');
    setPassword('');
    setFieldErrors({});
    setActionMessage(null);
    setIsCreateOpen(true);
  }

  async function handleCreateAdmin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});
    setActionMessage(null);

    const parsed = createAdminSchema.safeParse({
      fullName,
      email,
      phone,
      password,
    });
    if (!parsed.success) {
      setFieldErrors(mapZodFieldErrors(parsed.error));
      return;
    }

    setIsCreating(true);
    try {
      const result = await adminUsersApi.create(parsed.data);
      setAdmins((prev) =>
        prev.some((item) => item.id === result.admin.id)
          ? prev.map((item) =>
              item.id === result.admin.id ? result.admin : item,
            )
          : [...prev, result.admin],
      );
      setIsCreateOpen(false);
      setPage(1);
      setActionMessage({
        variant: 'success',
        text: result.message,
      });
    } catch (error) {
      setActionMessage({
        variant: 'error',
        text: extractApiErrorMessage(error),
      });
    } finally {
      setIsCreating(false);
    }
  }

  async function handleToggleStatus(admin: AdminUserItem) {
    setActionMessage(null);
    setTogglingId(admin.id);
    try {
      const updated = await adminUsersApi.updateStatus(
        admin.id,
        !admin.isActive,
      );
      setAdmins((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      setActionMessage({
        variant: 'success',
        text: updated.isActive
          ? `Cuenta ${updated.email} reactivada.`
          : `Cuenta ${updated.email} desactivada.`,
      });
    } catch (error) {
      setActionMessage({
        variant: 'error',
        text: extractApiErrorMessage(error),
      });
    } finally {
      setTogglingId(null);
    }
  }

  const activeCount = admins.filter((a) => a.isActive).length;
  const rangeStart = filteredAdmins.length === 0 ? 0 : startIndex + 1;
  const rangeEnd = Math.min(startIndex + pageSize, filteredAdmins.length);

  return (
    <div className="space-y-6">
      {/* Encabezado + métricas + CTA */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-950">
            Administradores
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            Crea y gestiona cuentas con privilegios administrativos. El registro público de administradores está bloqueado.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <StatusTag
            label={`${activeCount} activo${activeCount === 1 ? '' : 's'}`}
            tone="solid"
            icon={<ShieldCheck className="h-3 w-3" />}
          />
          <StatusTag label={`${admins.length} total`} tone="neutral" />
          <Button
            label="Nuevo administrador"
            variant="primary"
            size="md"
            icon={<Plus className="h-4 w-4" />}
            onClick={openCreateModal}
          />
        </div>
      </div>

      {actionMessage ? (
        <AlertBanner
          variant={actionMessage.variant}
          message={actionMessage.text}
        />
      ) : null}

      {/* Barra de búsqueda y filtro */}
      <Card elevation="low" padding={4} width="100%">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-8">
            <TextInput
              label="Buscar por nombre, correo o teléfono"
              size="md"
              width="100%"
              startIcon={<Search className="h-4 w-4 text-zinc-400" />}
              value={searchQuery}
              onChange={(val) => {
                setSearchQuery(val);
                setPage(1);
              }}
              placeholder="Ej. admin@horizoncommerce.co"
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

      {/* Listado de administradores en filas a ancho completo */}
      <Card elevation="low" padding={0} width="100%">
        {loadError ? (
          <div className="p-4">
            <AlertBanner variant="error" message={loadError} />
          </div>
        ) : null}

        {isLoading ? (
          <p className="py-12 text-center text-sm text-zinc-500">
            Cargando administradores...
          </p>
        ) : paginatedAdmins.length === 0 ? (
          <p className="py-12 text-center text-sm text-zinc-500">
            No se encontraron administradores con los filtros aplicados.
          </p>
        ) : (
          <>
            <div className="divide-y divide-zinc-200">
              {paginatedAdmins.map((admin) => {
                const isSelf = currentUser?.id === admin.id;
                const cannotDeactivate =
                  admin.isActive && (isSelf || activeCount <= 1);

                return (
                  <div
                    key={admin.id}
                    className="flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-zinc-50/60 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[3px] border border-zinc-900 bg-zinc-950 font-mono text-[11px] font-semibold tracking-wider text-white">
                        {getInitials(admin.fullName)}
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-semibold text-zinc-950">
                            {admin.fullName}
                          </p>
                          {isSelf ? (
                            <StatusTag label="Tú" tone="emphasis" />
                          ) : null}
                          <StatusTag
                            label={admin.isActive ? 'Activo' : 'Inactivo'}
                            tone={admin.isActive ? 'solid' : 'subtle'}
                            showIndicator
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-zinc-600">
                          <span className="truncate">{admin.email}</span>
                          {admin.phone ? <span>· {admin.phone}</span> : null}
                          <span className="text-zinc-400">
                            · Creado el{' '}
                            {new Date(admin.createdAt).toLocaleDateString(
                              'es-CO',
                            )}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 pl-13 sm:pl-0">
                      <Button
                        label={admin.isActive ? 'Desactivar' : 'Activar'}
                        variant={admin.isActive ? 'secondary' : 'primary'}
                        size="sm"
                        isDisabled={cannotDeactivate}
                        tooltip={
                          isSelf
                            ? 'No puedes desactivar tu propia cuenta'
                            : activeCount <= 1 && admin.isActive
                              ? 'Debe existir al menos un administrador activo'
                              : undefined
                        }
                        isLoading={togglingId === admin.id}
                        onClick={() => handleToggleStatus(admin)}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-col items-center justify-between gap-3 border-t border-zinc-200 px-4 py-3 sm:flex-row sm:px-5">
              <p className="text-xs text-zinc-500">
                Mostrando {rangeStart}–{rangeEnd} de {filteredAdmins.length}{' '}
                administrador{filteredAdmins.length === 1 ? '' : 'es'}
              </p>

              <Pagination
                page={safePage}
                totalItems={filteredAdmins.length}
                pageSize={pageSize}
                pageSizeOptions={[10, 20, 50]}
                onChange={(nextPage) => setPage(nextPage)}
                onPageSizeChange={(nextSize) => {
                  setPageSize(nextSize);
                  setPage(1);
                }}
                size="sm"
                label="Paginación de administradores"
              />
            </div>
          </>
        )}
      </Card>

      {/* Modal: Crear nuevo administrador */}
      <Dialog
        isOpen={isCreateOpen}
        onOpenChange={(open) => setIsCreateOpen(open)}
        purpose="form"
        width={480}
        maxHeight="88dvh"
        padding={5}
      >
        <div className="max-h-[calc(88dvh-2.5rem)] space-y-5 overflow-y-auto pr-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-[10px] tracking-[0.18em] text-zinc-400 uppercase">
                RBAC
              </p>
              <h2 className="mt-0.5 text-base font-semibold text-zinc-950">
                Nuevo administrador
              </h2>
              <p className="text-xs text-zinc-500">
                Acceso inmediato al panel privado
              </p>
            </div>

            <Button
              label="Cerrar ventana"
              variant="ghost"
              size="sm"
              icon={<X className="h-4 w-4" />}
              isIconOnly
              onClick={() => setIsCreateOpen(false)}
            />
          </div>

          <Divider />

          <form onSubmit={handleCreateAdmin} className="space-y-4" noValidate>
            <FormField
              label="Nombre completo"
              name="fullName"
              value={fullName}
              onChange={setFullName}
              error={fieldErrors.fullName}
              placeholder="César Díaz"
            />
            <FormField
              label="Correo electrónico"
              name="email"
              type="email"
              value={email}
              onChange={setEmail}
              error={fieldErrors.email}
              placeholder="ops@horizoncommerce.co"
            />
            <FormField
              label="Teléfono"
              name="phone"
              type="tel"
              isOptional
              value={phone}
              onChange={setPhone}
              error={fieldErrors.phone}
              placeholder="300 000 0000"
            />
            <FormField
              label="Contraseña inicial (mín. 8 caracteres)"
              name="password"
              type="password"
              value={password}
              onChange={setPassword}
              error={fieldErrors.password}
              placeholder="••••••••"
            />

            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                label="Cancelar"
                variant="secondary"
                size="md"
                onClick={() => setIsCreateOpen(false)}
              />
              <Button
                type="submit"
                label="Crear administrador"
                variant="primary"
                size="md"
                isLoading={isCreating}
              />
            </div>
          </form>
        </div>
      </Dialog>
    </div>
  );
}

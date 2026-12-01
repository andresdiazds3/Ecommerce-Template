import { Badge, Button, Card, Divider } from '@astryxdesign/core';
import { ShieldCheck, UserPlus } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { adminUsersApi } from '@/features/admin/users/api/adminUsers.api';
import {
  createAdminSchema,
  type AdminUserItem,
} from '@/features/admin/users/dto/adminUsers.dto';
import { extractApiErrorMessage } from '@/features/auth/api/auth.api';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { AlertBanner } from '@/shared/components/ui/AlertBanner';
import { FormField } from '@/shared/components/ui/FormField';
import { mapZodFieldErrors } from '@/shared/utils/zodErrors';

/**
 * Vista de gestión exclusiva de cuentas ADMIN (HU-05 / RF-16).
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

  // Estado del formulario de creación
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
      setFullName('');
      setEmail('');
      setPhone('');
      setPassword('');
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
      const updated = await adminUsersApi.updateStatus(admin.id, !admin.isActive);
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

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-950">
            Administradores
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            Crea y gestiona cuentas con privilegios administrativos. El registro público de administradores está bloqueado.
          </p>
        </div>
        <Badge
          label={`${activeCount} activo${activeCount === 1 ? '' : 's'}`}
          variant="neutral"
          icon={<ShieldCheck className="h-3.5 w-3.5" />}
        />
      </div>

      {actionMessage ? (
        <AlertBanner variant={actionMessage.variant} message={actionMessage.text} />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Formulario de alta de nuevo ADMIN */}
        <div className="lg:col-span-5">
          <Card elevation="low" padding={5} width="100%">
            <div className="space-y-5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-black text-white">
                  <UserPlus className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-zinc-950">
                    Nuevo administrador
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Acceso inmediato al panel privado
                  </p>
                </div>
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
                <Button
                  type="submit"
                  label="Crear administrador"
                  variant="primary"
                  size="lg"
                  width="100%"
                  isLoading={isCreating}
                />
              </form>
            </div>
          </Card>
        </div>

        {/* Listado de administradores */}
        <div className="lg:col-span-7">
          <Card elevation="low" padding={5} width="100%">
            <div className="space-y-4">
              <h2 className="text-base font-semibold text-zinc-950">
                Cuentas administrativas registradas
              </h2>

              {loadError ? <AlertBanner variant="error" message={loadError} /> : null}

              {isLoading ? (
                <p className="py-8 text-center text-sm text-zinc-500">
                  Cargando administradores...
                </p>
              ) : admins.length === 0 ? (
                <p className="py-8 text-center text-sm text-zinc-500">
                  No hay administradores registrados.
                </p>
              ) : (
                <div className="divide-y divide-zinc-200">
                  {admins.map((admin) => {
                    const isSelf = currentUser?.id === admin.id;
                    const cannotDeactivate =
                      admin.isActive && (isSelf || activeCount <= 1);

                    return (
                      <div
                        key={admin.id}
                        className="flex flex-col gap-3 py-4 first:pt-1 last:pb-1 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate text-sm font-semibold text-zinc-950">
                              {admin.fullName}
                            </p>
                            {isSelf ? (
                              <Badge label="Tú" variant="neutral" />
                            ) : null}
                            <Badge
                              label={admin.isActive ? 'Activo' : 'Inactivo'}
                              variant={admin.isActive ? 'success' : 'error'}
                            />
                          </div>
                          <p className="truncate text-xs text-zinc-600">
                            {admin.email}
                          </p>
                          <p className="text-[11px] text-zinc-400">
                            Creado el{' '}
                            {new Date(admin.createdAt).toLocaleDateString('es-CO')}
                          </p>
                        </div>

                        <div className="shrink-0">
                          <Button
                            label={admin.isActive ? 'Desactivar' : 'Activar'}
                            variant={admin.isActive ? 'secondary' : 'primary'}
                            size="sm"
                            isDisabled={cannotDeactivate}
                            isLoading={togglingId === admin.id}
                            onClick={() => handleToggleStatus(admin)}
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

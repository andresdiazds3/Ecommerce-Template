import {
  Button,
  Card,
  Divider,
  RadioList,
  RadioListItem,
  Skeleton,
  Switch,
  TextArea,
} from '@astryxdesign/core';
import { Save, Settings, Truck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { storeSettingsApi } from '@/features/admin/settings/api/adminSettings.api';
import {
  adminSettingsFormSchema,
  type ShippingMode,
} from '@/features/admin/settings/dto/adminSettings.dto';
import { useStoreSettingsStore } from '@/features/admin/settings/store/storeSettings.store';
import { extractApiErrorMessage } from '@/features/auth/api/auth.api';
import { AlertBanner } from '@/shared/components/ui/AlertBanner';
import { FormField } from '@/shared/components/ui/FormField';
import { StatusTag } from '@/shared/components/ui/StatusTag';
import { formatCOP } from '@/shared/utils/currency';
import { mapZodFieldErrors } from '@/shared/utils/zodErrors';

/**
 * Pantalla administrativa `/admin/configuracion` construida sobre Meta Astryx.
 * Permite al dueño de la tienda controlar identidad, tarifas de envío por zona,
 * umbral de envío gratis, métodos de pago (incluyendo Contraentrega) y plantilla de WhatsApp.
 */
export function AdminSettingsPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [storeName, setStoreName] = useState('');
  const [originCity, setOriginCity] = useState('');
  const [shippingMode, setShippingMode] =
    useState<ShippingMode>('FLAT_NATIONAL');
  const [flatShippingCop, setFlatShippingCop] = useState('15000');
  const [localCityShippingCop, setLocalCityShippingCop] = useState('8000');
  const [nationalShippingCop, setNationalShippingCop] = useState('15000');
  const [freeShippingThresholdCop, setFreeShippingThresholdCop] =
    useState('200000');
  const [enableMercadoPago, setEnableMercadoPago] = useState(true);
  const [enableBankTransfer, setEnableBankTransfer] = useState(true);
  const syncStoreFlags = useStoreSettingsStore(
    (state) => state.syncFromSettings,
  );
  const [enableCashOnDelivery, setEnableCashOnDelivery] = useState(false);
  const [trackInventory, setTrackInventory] = useState(true);
  const [enableCategories, setEnableCategories] = useState(true);
  const [whatsappMessageTemplate, setWhatsappMessageTemplate] = useState('');
  const [codEmailMessageTemplate, setCodEmailMessageTemplate] = useState('');
  const [orderNotificationEmail, setOrderNotificationEmail] = useState('');

  useEffect(() => {
    let active = true;
    storeSettingsApi
      .getAdmin()
      .then((settings) => {
        if (!active) return;
        setStoreName(settings.storeName);
        setOriginCity(settings.originCity);
        setShippingMode(settings.shippingMode);
        setFlatShippingCop(String(settings.flatShippingCop));
        setLocalCityShippingCop(String(settings.localCityShippingCop));
        setNationalShippingCop(String(settings.nationalShippingCop));
        setFreeShippingThresholdCop(String(settings.freeShippingThresholdCop));
        setEnableMercadoPago(settings.enableMercadoPago);
        setEnableBankTransfer(settings.enableBankTransfer);
        setEnableCashOnDelivery(settings.enableCashOnDelivery);
        setTrackInventory(settings.trackInventory);
        setEnableCategories(settings.enableCategories ?? true);
        syncStoreFlags({
          trackInventory: settings.trackInventory,
          enableCategories: settings.enableCategories ?? true,
        });
        setWhatsappMessageTemplate(settings.whatsappMessageTemplate ?? '');
        setCodEmailMessageTemplate(settings.codEmailMessageTemplate ?? '');
        setOrderNotificationEmail(settings.orderNotificationEmail ?? '');
        setLoadError(null);
      })
      .catch((error) => {
        if (!active) return;
        setLoadError(extractApiErrorMessage(error));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [syncStoreFlags]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});
    setSaveError(null);
    setSaveSuccess(null);

    const parsed = adminSettingsFormSchema.safeParse({
      storeName,
      originCity,
      shippingMode,
      flatShippingCop,
      localCityShippingCop,
      nationalShippingCop,
      freeShippingThresholdCop,
      enableMercadoPago,
      enableBankTransfer,
      enableCashOnDelivery,
      trackInventory,
      enableCategories,
      whatsappMessageTemplate,
      codEmailMessageTemplate,
      orderNotificationEmail,
    });

    if (!parsed.success) {
      const mapped = mapZodFieldErrors(parsed.error);
      setFieldErrors(mapped);
      if (mapped.enableMercadoPago) {
        setSaveError(mapped.enableMercadoPago);
      }
      return;
    }

    setIsSaving(true);
    try {
      const updated = await storeSettingsApi.updateAdmin(parsed.data);
      setStoreName(updated.storeName);
      setOriginCity(updated.originCity);
      setShippingMode(updated.shippingMode);
      setFlatShippingCop(String(updated.flatShippingCop));
      setLocalCityShippingCop(String(updated.localCityShippingCop));
      setNationalShippingCop(String(updated.nationalShippingCop));
      setFreeShippingThresholdCop(String(updated.freeShippingThresholdCop));
      setEnableMercadoPago(updated.enableMercadoPago);
      setEnableBankTransfer(updated.enableBankTransfer);
      setEnableCashOnDelivery(updated.enableCashOnDelivery);
      setTrackInventory(updated.trackInventory);
      setEnableCategories(updated.enableCategories ?? true);
      syncStoreFlags({
        trackInventory: updated.trackInventory,
        enableCategories: updated.enableCategories ?? true,
      });
      setWhatsappMessageTemplate(updated.whatsappMessageTemplate ?? '');
      setCodEmailMessageTemplate(updated.codEmailMessageTemplate ?? '');
      setOrderNotificationEmail(updated.orderNotificationEmail ?? '');
      setSaveSuccess(
        'Configuración guardada. Los cambios ya aplican en tiempo real en el checkout.',
      );
    } catch (error) {
      setSaveError(extractApiErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton width="40%" height={32} />
        <Skeleton width="100%" height={220} />
        <Skeleton width="100%" height={220} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 border-b border-zinc-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.18em] text-zinc-400 uppercase">
            Comercio
          </p>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-semibold tracking-tight text-zinc-950">
            <Settings className="h-5 w-5" />
            Configuración de la Tienda
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            Define tus tarifas de envío en COP, umbral de envío gratis y qué
            métodos de pago verán tus clientes al finalizar compra.
          </p>
        </div>
        <StatusTag label="Aplicado en servidor" tone="solid" showIndicator />
      </div>

      {loadError ? <AlertBanner variant="error" message={loadError} /> : null}
      {saveError ? <AlertBanner variant="error" message={saveError} /> : null}
      {saveSuccess ? (
        <AlertBanner variant="success" message={saveSuccess} />
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        {/* 1. Identidad y ciudad sede */}
        <Card elevation="low" padding={5} width="100%">
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-semibold text-zinc-950">
                1. Identidad y ciudad sede
              </h2>
              <p className="text-xs text-zinc-500">
                La ciudad sede se usa para calcular tarifa local cuando activas
                envío diferenciado.
              </p>
            </div>
            <Divider />
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Nombre de la tienda"
                name="storeName"
                value={storeName}
                onChange={setStoreName}
                error={fieldErrors.storeName}
                placeholder="Ej. Horizon Commerce"
                isDisabled={isSaving}
              />
              <FormField
                label="Ciudad sede (envío local)"
                name="originCity"
                value={originCity}
                onChange={setOriginCity}
                error={fieldErrors.originCity}
                placeholder="Ej. Medellín"
                isDisabled={isSaving}
              />
            </div>
          </div>
        </Card>

        {/* 2. Reglas de envío en COP */}
        <Card elevation="low" padding={5} width="100%">
          <div className="space-y-5">
            <div className="flex items-center gap-2">
              <Truck className="h-4 w-4 text-zinc-900" />
              <h2 className="text-base font-semibold text-zinc-950">
                2. Tarifas y reglas de envío (COP)
              </h2>
            </div>

            <Divider />

            <RadioList
              label="Modalidad de envío"
              value={shippingMode}
              onChange={(val) => setShippingMode(val as ShippingMode)}
              width="100%"
              isDisabled={isSaving}
            >
              <RadioListItem
                value="FLAT_NATIONAL"
                align="first-line"
                label="Tarifa única nacional"
                description="Cobra el mismo valor de envío para cualquier ciudad de Colombia."
              />
              <RadioListItem
                value="LOCAL_AND_NATIONAL"
                align="first-line"
                label={`Diferenciada: Ciudad local (${originCity || 'sede'}) vs Nacional`}
                description="Aplica una tarifa más económica en tu ciudad y otra para el resto del país."
              />
              <RadioListItem
                value="FREE_ALL"
                align="first-line"
                label="Envío gratis en toda la tienda"
                description="Todos los pedidos tienen envío en $0 COP sin monto mínimo."
              />
            </RadioList>

            {shippingMode !== 'FREE_ALL' ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {shippingMode === 'FLAT_NATIONAL' ? (
                  <FormField
                    label="Tarifa única nacional (COP)"
                    name="flatShippingCop"
                    inputMode="numeric"
                    value={flatShippingCop}
                    onChange={setFlatShippingCop}
                    error={fieldErrors.flatShippingCop}
                    placeholder="15000"
                    isDisabled={isSaving}
                  />
                ) : (
                  <>
                    <FormField
                      label={`Tarifa local en ${originCity || 'tu ciudad'} (COP)`}
                      name="localCityShippingCop"
                      inputMode="numeric"
                      value={localCityShippingCop}
                      onChange={setLocalCityShippingCop}
                      error={fieldErrors.localCityShippingCop}
                      placeholder="8000"
                      isDisabled={isSaving}
                    />
                    <FormField
                      label="Tarifa resto del país (COP)"
                      name="nationalShippingCop"
                      inputMode="numeric"
                      value={nationalShippingCop}
                      onChange={setNationalShippingCop}
                      error={fieldErrors.nationalShippingCop}
                      placeholder="15000"
                      isDisabled={isSaving}
                    />
                  </>
                )}

                <FormField
                  label="Envío gratis desde (COP — usa 0 para desactivar)"
                  name="freeShippingThresholdCop"
                  inputMode="numeric"
                  value={freeShippingThresholdCop}
                  onChange={setFreeShippingThresholdCop}
                  error={fieldErrors.freeShippingThresholdCop}
                  placeholder="200000"
                  isDisabled={isSaving}
                />
              </div>
            ) : null}

            <p className="rounded-lg bg-[#f5f5f3] p-3 text-xs text-zinc-600">
              Vista previa:{' '}
              {shippingMode === 'FREE_ALL' ? (
                <strong>Envío gratis en todos los pedidos.</strong>
              ) : shippingMode === 'LOCAL_AND_NATIONAL' ? (
                <>
                  <strong>{formatCOP(Number(localCityShippingCop) || 0)}</strong>{' '}
                  en {originCity || 'ciudad sede'} ·{' '}
                  <strong>{formatCOP(Number(nationalShippingCop) || 0)}</strong>{' '}
                  nacional
                  {Number(freeShippingThresholdCop) > 0
                    ? ` · Gratis desde ${formatCOP(Number(freeShippingThresholdCop))}`
                    : ' · Sin envío gratis por umbral'}
                  .
                </>
              ) : (
                <>
                  <strong>{formatCOP(Number(flatShippingCop) || 0)}</strong>{' '}
                  tarifa única
                  {Number(freeShippingThresholdCop) > 0
                    ? ` · Gratis desde ${formatCOP(Number(freeShippingThresholdCop))}`
                    : ' · Sin envío gratis por umbral'}
                  .
                </>
              )}
            </p>
          </div>
        </Card>

        {/* 3. Catálogo, categorías e inventario */}
        <Card elevation="low" padding={5} width="100%">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-zinc-950">
                  3. Catálogo, categorías e inventario
                </h2>
                <p className="text-xs text-zinc-500">
                  Define si la tienda organiza el catálogo por categorías y si
                  controla existencias por variante.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <StatusTag
                  label={enableCategories ? 'Con categorías' : 'Sin categorías'}
                  tone={enableCategories ? 'solid' : 'subtle'}
                  showIndicator
                />
                <StatusTag
                  label={trackInventory ? 'Con inventario' : 'Sin inventario'}
                  tone={trackInventory ? 'solid' : 'subtle'}
                  showIndicator
                />
              </div>
            </div>
            <Divider />

            <Switch
              label="Organizar catálogo por categorías"
              description={
                enableCategories
                  ? 'Activado: muestra secciones y filtros por categoría en la portada, el catálogo y la ficha de producto.'
                  : 'Desactivado: vende productos directamente sin exigir ni mostrar categorías (ideal para tiendas de un solo rubro o producto estrella). Tus categorías existentes se conservan intactas si decides reactivarlas.'
              }
              value={enableCategories}
              onChange={setEnableCategories}
              labelPosition="start"
              labelSpacing="spread"
              width="100%"
              isDisabled={isSaving}
            />

            <Divider />

            <Switch
              label="Controlar inventario por unidades (stock)"
              description={
                trackInventory
                  ? 'Activado: cada compra valida y descuenta stock atómicamente; al llegar a 0 el producto se muestra como Agotado.'
                  : 'Desactivado: tus clientes pueden comprar cualquier producto o variante Activo sin límite de unidades. Al desactivar un producto, los pagos pendientes en curso se cancelan automáticamente.'
              }
              value={trackInventory}
              onChange={setTrackInventory}
              labelPosition="start"
              labelSpacing="spread"
              width="100%"
              isDisabled={isSaving}
            />
          </div>
        </Card>

        {/* 4. Métodos de pago habilitados */}
        <Card elevation="low" padding={5} width="100%">
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-semibold text-zinc-950">
                4. Métodos de pago habilitados
              </h2>
              <p className="text-xs text-zinc-500">
                Activa o desactiva los métodos disponibles en el checkout. Al
                menos uno debe permanecer encendido.
              </p>
            </div>
            <Divider />

            <div className="space-y-4">
              <Switch
                label="Mercado Pago Checkout Pro"
                description="Pago inmediato online (PSE, tarjetas, Nequi, Daviplata) con reserva temporal de 10 minutos."
                value={enableMercadoPago}
                onChange={setEnableMercadoPago}
                labelPosition="start"
                labelSpacing="spread"
                width="100%"
                isDisabled={isSaving}
              />
              <Divider />
              <Switch
                label="Transferencia Bancaria + WhatsApp"
                description="Reserva inmediata de inventario en estado Pendiente de transferencia para coordinar por WhatsApp."
                value={enableBankTransfer}
                onChange={setEnableBankTransfer}
                labelPosition="start"
                labelSpacing="spread"
                width="100%"
                isDisabled={isSaving}
              />
              <Divider />
              <Switch
                label="Pago Contraentrega"
                description="El comprador reserva sus unidades y paga al recibir el pedido en su dirección."
                value={enableCashOnDelivery}
                onChange={setEnableCashOnDelivery}
                labelPosition="start"
                labelSpacing="spread"
                width="100%"
                isDisabled={isSaving}
              />
            </div>
          </div>
        </Card>

        {/* 5. Mensajes personalizados y notificaciones por correo */}
        <Card elevation="low" padding={5} width="100%">
          <div className="space-y-5">
            <div>
              <h2 className="text-base font-semibold text-zinc-950">
                5. Correos y mensajes personalizados (opcional)
              </h2>
              <p className="text-xs text-zinc-500">
                Configura el correo donde quieres recibir alertas de nuevos
                pedidos y personaliza los mensajes enviados al comprador.
                Variables disponibles en plantillas:{' '}
                <code className="rounded bg-zinc-100 px-1 py-0.5 font-mono text-[11px]">
                  {'{cliente}'}
                </code>
                ,{' '}
                <code className="rounded bg-zinc-100 px-1 py-0.5 font-mono text-[11px]">
                  {'{pedido}'}
                </code>
                ,{' '}
                <code className="rounded bg-zinc-100 px-1 py-0.5 font-mono text-[11px]">
                  {'{total}'}
                </code>
                .
              </p>
            </div>

            <Divider />

            <FormField
              label="Correo para recibir alertas de nuevos pedidos"
              name="orderNotificationEmail"
              type="email"
              isOptional
              value={orderNotificationEmail}
              onChange={setOrderNotificationEmail}
              error={fieldErrors.orderNotificationEmail}
              placeholder="Ej. ventas@tutienda.com (vacío = sin alertas por correo)"
              isDisabled={isSaving}
            />

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-zinc-700">
                Mensaje de Transferencia Bancaria (WhatsApp y correo al comprador)
              </p>
              <TextArea
                label="Plantilla de mensaje transferencia"
                isLabelHidden
                htmlName="whatsappMessageTemplate"
                isOptional
                rows={3}
                size="lg"
                width="100%"
                maxLength={500}
                htmlMaxLength={500}
                value={whatsappMessageTemplate}
                onChange={(val) => setWhatsappMessageTemplate(val)}
                placeholder="Ej. Hola {cliente}, recibimos tu pedido {pedido} por {total}. Te escribiremos a tu WhatsApp para enviarte los datos de transferencia..."
                isDisabled={isSaving}
                status={
                  fieldErrors.whatsappMessageTemplate
                    ? {
                        type: 'error',
                        message: fieldErrors.whatsappMessageTemplate,
                      }
                    : undefined
                }
              />
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-zinc-700">
                Mensaje de correo para Pago Contraentrega
              </p>
              <TextArea
                label="Plantilla de mensaje contraentrega"
                isLabelHidden
                htmlName="codEmailMessageTemplate"
                isOptional
                rows={3}
                size="lg"
                width="100%"
                maxLength={500}
                htmlMaxLength={500}
                value={codEmailMessageTemplate}
                onChange={(val) => setCodEmailMessageTemplate(val)}
                placeholder="Ej. Hola {cliente}, confirmamos tu pedido contraentrega {pedido}. Pagarás {total} al recibirlo en tu dirección..."
                isDisabled={isSaving}
                status={
                  fieldErrors.codEmailMessageTemplate
                    ? {
                        type: 'error',
                        message: fieldErrors.codEmailMessageTemplate,
                      }
                    : undefined
                }
              />
            </div>
          </div>
        </Card>

        <div className="flex justify-end">
          <Button
            type="submit"
            label={isSaving ? 'Guardando...' : 'Guardar configuración'}
            variant="primary"
            size="lg"
            icon={<Save className="h-4 w-4" />}
            isLoading={isSaving}
          />
        </div>
      </form>
    </div>
  );
}

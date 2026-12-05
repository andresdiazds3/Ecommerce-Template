import {
  Badge,
  Button,
  Card,
  Divider,
  RadioList,
  RadioListItem,
  TextArea,
} from '@astryxdesign/core';
import axios from 'axios';
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  Building2,
  Clock,
  Lock,
  ShoppingBag,
  UserCheck,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { storeSettingsApi } from '@/features/admin/settings/api/adminSettings.api';
import type { PublicStoreSettings } from '@/features/admin/settings/dto/adminSettings.dto';
import { extractApiErrorMessage } from '@/features/auth/api/auth.api';
import { useAuthStore } from '@/features/auth/store/auth.store';
import {
  computeCartSummary,
  useCartStore,
} from '@/features/cart/store/cart.store';
import { checkoutApi } from '@/features/checkout/api/checkout.api';
import { CheckoutOrderSummary } from '@/features/checkout/components/CheckoutOrderSummary';
import {
  checkoutFormSchema,
  type CheckoutQuoteResponse,
} from '@/features/checkout/dto/checkout.dto';
import { AlertBanner } from '@/shared/components/ui/AlertBanner';
import { FormField } from '@/shared/components/ui/FormField';
import { mapZodFieldErrors } from '@/shared/utils/zodErrors';

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `hz-chk-${crypto.randomUUID()}`;
  }
  return `hz-chk-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

/**
 * Valida que la URL de redirección devuelta por el backend apunte exclusivamente
 * a un destino HTTPS legítimo de Mercado Pago (defensa en profundidad contra Open Redirect).
 */
function isSafeMercadoPagoCheckoutUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    return (
      parsed.hostname === 'mercadopago.com.co' ||
      parsed.hostname.endsWith('.mercadopago.com.co') ||
      parsed.hostname === 'mercadopago.com' ||
      parsed.hostname.endsWith('.mercadopago.com') ||
      parsed.hostname.endsWith('.mercadolibre.com')
    );
  } catch {
    return false;
  }
}

function resolveCheckoutErrorMessage(error: unknown): string {
  if (!axios.isAxiosError(error) && error instanceof Error && error.message) {
    return error.message;
  }
  return extractApiErrorMessage(error);
}

/** Extrae el `variantId` cuando el servidor rechaza un artículo desactivado (`ITEM_INACTIVE`). */
function extractInactiveVariantId(error: unknown): string | null {
  if (!axios.isAxiosError(error)) return null;
  const payload = error.response?.data as
    | { error?: { details?: { reason?: string; variantId?: string } } }
    | undefined;
  const details = payload?.error?.details;
  if (details?.reason === 'ITEM_INACTIVE' && typeof details.variantId === 'string') {
    return details.variantId;
  }
  return null;
}

/**
 * Página principal de Checkout Server-Side + Mercado Pago Checkout Pro (`HU-15` / `RF-10` / `RF-11`).
 *
 * Protecciones implementadas:
 * 1. **Precios y stock 100% server-side:** Cotiza `{ variantId, quantity }` contra PostgreSQL
 *    (`POST /api/checkout/quote`) y sincroniza el carrito local si hubo cambios de precio o stock.
 * 2. **Anti-doble-clic síncrono + `Idempotency-Key`:** Combina `submittingRef` (bloqueo en 0 ms antes
 *    del siguiente ciclo de render de React) con cabecera `Idempotency-Key` para impedir órdenes
 *    duplicadas incluso ante toques rápidos o reintentos de red.
 * 3. **Validación anti-Open Redirect:** Verifica que `checkoutUrl` pertenezca a un dominio HTTPS
 *    oficial de Mercado Pago antes de ejecutar `window.location.assign(...)`.
 */
export function CheckoutPage() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const items = useCartStore((state) => state.items);
  const removeItem = useCartStore((state) => state.removeItem);
  const syncServerItems = useCartStore((state) => state.syncServerItems);
  const clearCart = useCartStore((state) => state.clearCart);
  const localSummary = useMemo(() => computeCartSummary(items), [items]);

  const [customerName, setCustomerName] = useState(user?.fullName ?? '');
  const [customerEmail, setCustomerEmail] = useState(user?.email ?? '');
  const [whatsappPhone, setWhatsappPhone] = useState(user?.phone ?? '');
  const [shippingAddress, setShippingAddress] = useState('');
  const [shippingCity, setShippingCity] = useState('');
  const [debouncedCity, setDebouncedCity] = useState('');
  const [shippingNotes, setShippingNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('MERCADO_PAGO');
  const [storeSettings, setStoreSettings] =
    useState<PublicStoreSettings | null>(null);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [quoteState, setQuoteState] = useState<{
    signature: string;
    data: CheckoutQuoteResponse | null;
    error: string | null;
    inactiveVariantId: string | null;
  }>({
    signature: '',
    data: null,
    error: null,
    inactiveVariantId: null,
  });
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Candado síncrono contra doble clic en el mismo tick de eventos + clave de idempotencia
  const submittingRef = useRef(false);
  const idempotencyKeyRef = useRef<string>(generateIdempotencyKey());
  const hasPrefilledFromUser = useRef(Boolean(user));

  // Autocompleta datos básicos cuando hidrata la sesión del comprador sin pisar ediciones manuales
  useEffect(() => {
    if (!user || hasPrefilledFromUser.current) return;
    hasPrefilledFromUser.current = true;
    setCustomerName((prev) => prev || user.fullName);
    setCustomerEmail((prev) => prev || user.email);
    setWhatsappPhone((prev) => prev || (user.phone ?? ''));
  }, [user]);

  // Carga la configuración comercial activa (envíos y métodos de pago habilitados por el admin)
  useEffect(() => {
    let active = true;
    storeSettingsApi
      .getPublic()
      .then((settings) => {
        if (!active) return;
        setStoreSettings(settings);
        setPaymentMethod((current) => {
          if (current === 'MERCADO_PAGO' && settings.enableMercadoPago) {
            return current;
          }
          if (current === 'BANK_TRANSFER' && settings.enableBankTransfer) {
            return current;
          }
          if (current === 'CASH_ON_DELIVERY' && settings.enableCashOnDelivery) {
            return current;
          }
          if (settings.enableMercadoPago) return 'MERCADO_PAGO';
          if (settings.enableBankTransfer) return 'BANK_TRANSFER';
          return 'CASH_ON_DELIVERY';
        });
      })
      .catch(() => {
        // Mantiene valores por defecto si no se pudo precargar settings
      });

    return () => {
      active = false;
    };
  }, []);

  // Debounce ligero sobre la ciudad destino para cotizar tarifa local vs nacional sin saturar la API
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedCity(shippingCity.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [shippingCity]);

  const itemsPayload = useMemo(
    () =>
      items.map((item) => ({
        variantId: item.variantId,
        quantity: item.quantity,
      })),
    [items],
  );
  const currentSignature = useMemo(
    () =>
      `${itemsPayload.map((i) => `${i.variantId}:${i.quantity}`).join('|')}@${debouncedCity.toLowerCase()}`,
    [itemsPayload, debouncedCity],
  );

  const isQuoting =
    itemsPayload.length > 0 && quoteState.signature !== currentSignature;

  // Cotización server-side reactiva ante cambios en el carrito o la ciudad de entrega
  useEffect(() => {
    if (itemsPayload.length === 0) return;

    let active = true;
    checkoutApi
      .quote(itemsPayload, debouncedCity || undefined)
      .then((quote) => {
        if (!active) return;
        setQuoteState({
          signature: currentSignature,
          data: quote,
          error: null,
          inactiveVariantId: null,
        });
        syncServerItems(quote.items);
      })
      .catch((error) => {
        if (!active) return;
        setQuoteState({
          signature: currentSignature,
          data: null,
          error: extractApiErrorMessage(error),
          inactiveVariantId: extractInactiveVariantId(error),
        });
      });

    return () => {
      active = false;
    };
  }, [itemsPayload, debouncedCity, currentSignature, syncServerItems]);

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-md space-y-5 py-16 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-zinc-100 text-zinc-400">
          <ShoppingBag className="h-6 w-6" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold text-zinc-950">
            No tienes artículos para finalizar compra
          </h1>
          <p className="text-sm text-zinc-500">
            Agrega productos al carrito antes de continuar al checkout.
          </p>
        </div>
        <div>
          <Button
            label="Ir al catálogo"
            variant="primary"
            size="lg"
            icon={<ArrowRight className="h-4 w-4" />}
            onClick={() => navigate('/catalogo')}
          />
        </div>
      </div>
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;

    setFieldErrors({});
    setSubmitError(null);

    const parsed = checkoutFormSchema.safeParse({
      customerName,
      customerEmail,
      whatsappPhone,
      shippingAddress,
      shippingCity,
      shippingNotes,
    });

    if (!parsed.success) {
      setFieldErrors(mapZodFieldErrors(parsed.error));
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);

    const requestPayload = {
      customerName: parsed.data.customerName,
      customerEmail: parsed.data.customerEmail,
      whatsappPhone: parsed.data.whatsappPhone,
      shippingAddress: parsed.data.shippingAddress,
      shippingCity: parsed.data.shippingCity,
      shippingNotes: parsed.data.shippingNotes || null,
      items: itemsPayload,
    };

    try {
      if (
        paymentMethod === 'BANK_TRANSFER' ||
        paymentMethod === 'CASH_ON_DELIVERY'
      ) {
        const response =
          paymentMethod === 'BANK_TRANSFER'
            ? await checkoutApi.createBankTransferCheckout(
                requestPayload,
                idempotencyKeyRef.current,
              )
            : await checkoutApi.createCashOnDeliveryCheckout(
                requestPayload,
                idempotencyKeyRef.current,
              );

        try {
          sessionStorage.setItem(
            `horizon_bank_transfer_${response.orderNumber}`,
            JSON.stringify(response),
          );
        } catch {
          // sessionStorage puede estar restringido en modo privado; location.state respalda la vista
        }

        clearCart();
        navigate(
          `/checkout/transferencia?orderNumber=${encodeURIComponent(response.orderNumber)}`,
          { replace: true, state: { transferOrder: response } },
        );
        return;
      }

      const response = await checkoutApi.createMercadoPagoCheckout(
        requestPayload,
        idempotencyKeyRef.current,
      );

      if (!isSafeMercadoPagoCheckoutUrl(response.checkoutUrl)) {
        throw new Error(
          'La URL de redirección recibida no pertenece a un dominio seguro de Mercado Pago.',
        );
      }

      window.location.assign(response.checkoutUrl);
    } catch (error) {
      setSubmitError(resolveCheckoutErrorMessage(error));
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Encabezado */}
      <div className="flex flex-col gap-3 border-b border-zinc-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.18em] text-zinc-400 uppercase">
            Pago seguro
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-950 sm:text-3xl">
            Finalizar compra
          </h1>
        </div>

        <Button
          label="Volver al carrito"
          variant="ghost"
          size="sm"
          icon={<ArrowLeft className="h-4 w-4" />}
          onClick={() => navigate('/carrito')}
        />
      </div>

      {quoteState.error ? (
        <div className="space-y-2.5">
          <AlertBanner variant="error" message={quoteState.error} />
          {quoteState.inactiveVariantId ? (
            <div className="flex justify-end">
              <Button
                type="button"
                label="Retirar artículo no disponible del carrito"
                variant="secondary"
                size="sm"
                onClick={() => {
                  if (quoteState.inactiveVariantId) {
                    removeItem(quoteState.inactiveVariantId);
                    setSubmitError(null);
                  }
                }}
              />
            </div>
          ) : null}
        </div>
      ) : null}

      {submitError ? (
        <AlertBanner variant="error" message={submitError} />
      ) : null}

      <form
        onSubmit={handleSubmit}
        noValidate
        className="grid gap-8 lg:grid-cols-12 lg:items-start"
      >
        {/* Columna izquierda: Datos del comprador, envío y método de pago */}
        <div className="space-y-6 lg:col-span-7">
          {/* Banner informativo Guest Checkout vs Cuenta activa */}
          <Card elevation="none" padding={4} width="100%">
            {user ? (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-700">
                <div className="flex items-center gap-2">
                  <UserCheck className="h-4 w-4 shrink-0 text-emerald-700" />
                  <span>
                    Comprando con tu cuenta{' '}
                    <strong className="font-semibold text-zinc-950">
                      {user.email}
                    </strong>
                  </span>
                </div>
                <Badge label="Sesión activa" variant="success" />
              </div>
            ) : (
              <div className="flex flex-col gap-2 text-xs text-zinc-600 sm:flex-row sm:items-center sm:justify-between">
                <p>
                  Puedes comprar rápido como <strong>invitado</strong>. Si luego
                  creas o verificas tu cuenta con este mismo correo, tu pedido
                  aparecerá automáticamente en <em>Mis Pedidos</em>.
                </p>
                <Link
                  to="/login"
                  className="shrink-0 font-semibold text-zinc-950 underline-offset-4 hover:underline"
                >
                  Iniciar sesión
                </Link>
              </div>
            )}
          </Card>

          {/* Sección 1: Contacto y Envío */}
          <Card elevation="low" padding={5} width="100%">
            <div className="space-y-5">
              <div>
                <h2 className="text-base font-semibold text-zinc-950">
                  1. Datos de contacto y entrega
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Usaremos tu correo para enviarte la confirmación y tu WhatsApp
                  para novedades de despacho.
                </p>
              </div>

              <Divider />

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <FormField
                    label="Nombre completo de quien recibe"
                    name="customerName"
                    autoComplete="name"
                    value={customerName}
                    onChange={setCustomerName}
                    error={fieldErrors.customerName}
                    placeholder="Ej. Laura Gómez Pérez"
                    isDisabled={isSubmitting}
                  />
                </div>

                <FormField
                  label="Correo electrónico"
                  name="customerEmail"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={customerEmail}
                  onChange={setCustomerEmail}
                  error={fieldErrors.customerEmail}
                  placeholder="tu@correo.com"
                  isDisabled={isSubmitting}
                />

                <FormField
                  label="Celular / WhatsApp (+57)"
                  name="whatsappPhone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={whatsappPhone}
                  onChange={setWhatsappPhone}
                  error={fieldErrors.whatsappPhone}
                  placeholder="300 123 4567"
                  isDisabled={isSubmitting}
                />

                <div className="sm:col-span-2">
                  <FormField
                    label="Dirección exacta de entrega"
                    name="shippingAddress"
                    autoComplete="street-address"
                    value={shippingAddress}
                    onChange={setShippingAddress}
                    error={fieldErrors.shippingAddress}
                    placeholder="Calle 10 # 20-30, Apto 401, Barrio El Poblado"
                    isDisabled={isSubmitting}
                  />
                </div>

                <div className="sm:col-span-2">
                  <FormField
                    label="Ciudad / Municipio y Departamento"
                    name="shippingCity"
                    autoComplete="address-level2"
                    value={shippingCity}
                    onChange={setShippingCity}
                    error={fieldErrors.shippingCity}
                    placeholder="Ej. Medellín, Antioquia"
                    isDisabled={isSubmitting}
                  />
                </div>

                <div className="sm:col-span-2">
                  <TextArea
                    label="Notas o referencias de entrega"
                    htmlName="shippingNotes"
                    isOptional
                    rows={3}
                    size="lg"
                    width="100%"
                    maxLength={300}
                    htmlMaxLength={300}
                    value={shippingNotes}
                    onChange={(val) => setShippingNotes(val)}
                    placeholder="Ej. Dejar en portería principal o timbre 401"
                    isDisabled={isSubmitting}
                    status={
                      fieldErrors.shippingNotes
                        ? { type: 'error', message: fieldErrors.shippingNotes }
                        : undefined
                    }
                  />
                </div>
              </div>
            </div>
          </Card>

          {/* Sección 2: Método de Pago */}
          <Card elevation="low" padding={5} width="100%">
            <div className="space-y-5">
              <div>
                <h2 className="text-base font-semibold text-zinc-950">
                  2. Método de pago
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Selecciona cómo deseas completar tu pedido en pesos
                  colombianos (COP).
                </p>
              </div>

              <Divider />

              <RadioList
                label="Opciones de pago disponibles"
                isLabelHidden
                value={paymentMethod}
                onChange={setPaymentMethod}
                width="100%"
                isDisabled={isSubmitting}
              >
                {storeSettings?.enableMercadoPago !== false ? (
                  <RadioListItem
                    value="MERCADO_PAGO"
                    align="first-line"
                    label="Mercado Pago Checkout Pro"
                    description="Paga en línea con PSE, tarjetas débito/crédito, Nequi, Daviplata o efectivo en Efecty."
                    endContent={<Badge label="Inmediato" variant="success" />}
                  />
                ) : null}
                {storeSettings?.enableBankTransfer !== false ? (
                  <RadioListItem
                    value="BANK_TRANSFER"
                    align="first-line"
                    label="Transferencia Bancaria + WhatsApp"
                    description="Reserva tus unidades de inmediato y nuestro equipo te escribirá a tu WhatsApp (+57) con los datos para transferir."
                    endContent={
                      <Badge label="Reserva inmediata" variant="neutral" />
                    }
                  />
                ) : null}
                {storeSettings?.enableCashOnDelivery ? (
                  <RadioListItem
                    value="CASH_ON_DELIVERY"
                    align="first-line"
                    label="Pago Contraentrega"
                    description="Reserva tus unidades ahora y paga al recibir el pedido en tu dirección."
                    endContent={<Badge label="Al recibir" variant="info" />}
                  />
                ) : null}
              </RadioList>

              <div className="flex items-start gap-2.5 rounded-lg border border-zinc-200 bg-[#f7f7f5] p-3 text-xs leading-relaxed text-zinc-600">
                {paymentMethod === 'BANK_TRANSFER' ? (
                  <>
                    <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-zinc-900" />
                    <p>
                      Al confirmar reservamos tus unidades en estado{' '}
                      <strong className="font-semibold text-zinc-950">
                        Pendiente de transferencia
                      </strong>{' '}
                      y nos pondremos en contacto contigo al WhatsApp que
                      registraste para coordinar el pago y despacho.
                    </p>
                  </>
                ) : paymentMethod === 'CASH_ON_DELIVERY' ? (
                  <>
                    <Banknote className="mt-0.5 h-4 w-4 shrink-0 text-zinc-900" />
                    <p>
                      Al confirmar reservamos tus unidades de inmediato para
                      despacho. Pagarás el total al momento de recibir el pedido
                      en tu dirección.
                    </p>
                  </>
                ) : (
                  <>
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-zinc-900" />
                    <p>
                      Al continuar serás redirigido a la pasarela segura de{' '}
                      <strong className="font-semibold text-zinc-950">
                        Mercado Pago
                      </strong>
                      . El enlace de pago y la reserva de tus unidades tienen
                      una vigencia de{' '}
                      <strong className="font-semibold text-zinc-950">
                        10 minutos
                      </strong>
                      .
                    </p>
                  </>
                )}
              </div>

              <div className="pt-1">
                <Button
                  type="submit"
                  label={
                    isSubmitting
                      ? paymentMethod === 'MERCADO_PAGO'
                        ? 'Conectando con Mercado Pago...'
                        : 'Reservando tu pedido...'
                      : paymentMethod === 'BANK_TRANSFER'
                        ? 'Confirmar pedido por transferencia'
                        : paymentMethod === 'CASH_ON_DELIVERY'
                          ? 'Confirmar pedido contraentrega'
                          : 'Pagar de forma segura con Mercado Pago'
                  }
                  variant="primary"
                  size="lg"
                  width="100%"
                  icon={
                    paymentMethod === 'BANK_TRANSFER' ? (
                      <Building2 className="h-4 w-4" />
                    ) : paymentMethod === 'CASH_ON_DELIVERY' ? (
                      <Banknote className="h-4 w-4" />
                    ) : (
                      <Lock className="h-4 w-4" />
                    )
                  }
                  isLoading={isSubmitting}
                  isDisabled={Boolean(quoteState.error)}
                />
              </div>
            </div>
          </Card>
        </div>

        {/* Columna derecha: Resumen server-side */}
        <div className="lg:sticky lg:top-24 lg:col-span-5">
          <CheckoutOrderSummary
            localItems={items}
            localSummary={localSummary}
            serverQuote={quoteState.data}
            isQuoting={isQuoting}
          />
        </div>
      </form>
    </div>
  );
}

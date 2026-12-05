# AGENTS.md — Horizon Commerce Core

Guía operativa para asistentes de IA y desarrolladores que trabajen en este repositorio.
Lee `docs/PROJECT_CONTEXT.md` antes de implementar nuevas historias de usuario para respetar el alcance congelado y el avance actual.

---

## 1. Arquitectura y Reglas de Código

### Backend (`backend/`)
- **Estilo:** Modular por dominio en `src/modules/<modulo>/` con capas internas:
  - `*.dto.ts`: Esquemas Zod, tipos inferidos (`z.infer`) y **todas las interfaces/tipos de dominio y persistencia del módulo** (mantener `*.service.ts` y `*.repository.ts` limpios de bloques de interfaces).
  - `*.repository.ts`: Único punto que accede a Prisma. Sus métodos deben aceptar `tx?: DbClient` para participar en transacciones ACID (`prisma.$transaction`).
  - `*.service.ts`: Lógica de negocio pura con **inyección de dependencias por constructor** (repositorios + providers).
  - `*.controller.ts`: Solo traducción HTTP (`req` / `res`), sin lógica de negocio.
  - `*.container.ts`: Ensamblado manual de dependencias.
  - `*.routes.ts`: Registro de rutas + middlewares (`authMiddleware`, `optionalAuthenticate`, `requireRole`, `validate`, `rateLimit`).
- **Providers (`src/shared/providers/`):** Toda integración externa (correo `IEmailProvider`, almacenamiento `IStorageProvider` en Cloudflare R2, pagos `IPaymentProvider` sobre Mercado Pago **Orders API**) debe implementarse detrás de una interfaz TypeScript.
- **Errores y Logs:** Usar `AppError` (`src/shared/errors/AppError.ts`) delegando al `errorHandler` centralizado y sanitizar siempre entradas/errores externos con `sanitizeForLog()` (`src/shared/utils/logSanitizer.ts`, mitigación CWE-117).

### Frontend (`frontend/`)
- **Estilo:** *Feature-Based* en `src/features/<feature>/` (`api/`, `components/`, `dto/`, `pages/`, `store/`).
- **UI System:** Componentes de **Meta Astryx (`@astryxdesign/core`)** + Tailwind CSS v4 *mobile-first* (desde 360 px sin scroll horizontal). Tokens de marca en `src/index.css` y configuración base en `src/config/store.config.ts`.
- **HTTP:** Usar siempre `httpClient` (`src/shared/api/httpClient.ts`). No instanciar `axios` suelto ni hardcodear URLs.
- **Rutas y Guardias:** Definir rutas en `src/app/router.tsx` y protegerlas con `ProtectedRoute` / `AdminRoute` en `src/app/guards/`.

---

## 2. Reglas Críticas de Seguridad e Integridad (No Negociables)
1. **Precios en COP (`Int`) y Configuración Dinámica:** Todos los montos están en pesos colombianos enteros sin decimales. El cálculo de totales, descuentos y envío en checkout (`FLAT_NATIONAL`, `LOCAL_AND_NATIONAL`, `FREE_ALL`, umbral de envío gratis) se ejecuta **100% en el backend** contra PostgreSQL (`products`, `product_variants` y `store_settings`).
2. **Stock ACID y Reserva Atómica Temporal:** Toda reserva o descuento usa `prisma.$transaction` con condición atómica `stock >= quantity` (ordenada por `variantId` contra *deadlocks*) respaldada por `CHECK (stock >= 0)`.
   - En **Mercado Pago Checkout Pro**, el stock se reserva atómicamente al iniciar el pago (`stockDeducted = true`) con vigencia de **10 minutos (`MP_ORDER_EXPIRATION=PT10M`)**, liberación instantánea (`0 s`) si el mismo comprador reintenta y limpieza automática de reservas vencidas (`releaseExpiredMercadoPagoReservations`).
   - En **Transferencia Bancaria (`PENDING_TRANSFER`)** y **Pago Contraentrega (`CASH_ON_DELIVERY`)**, el stock también se reserva atómicamente al confirmar el pedido.
3. **Mercado Pago Orders API + Webhooks HMAC-SHA256:**
   - Usar **Orders API (`POST /v1/orders` con `type: "online"`, `processing_mode: "manual"`, `POST /v1/orders/{id}/cancel`, `GET /v1/orders/{id}`)** y **NO** la API legada de Preferences. En Colombia (`COP`), `total_amount` y `unit_price` son cadenas enteras sin decimales cuya suma debe igualar exactamente el total; `success_url`/`auto_return`/`callback_url` solo se envían cuando las URLs son `https://` públicas.
   - En webhooks (`POST /api/webhooks/mercadopago`), validar firma HMAC-SHA256 (`x-signature`) con `crypto.timingSafeEqual` y ventana anti-replay (soportando `ts` en segundos y milisegundos), verificar estado real servidor-a-servidor (`GET /v1/orders/{id}` o fallback `GET /v1/payments/{id}`), validar monto acreditado y garantizar idempotencia por transición (`resourceType:resourceId:status`) en `WebhookEvent.mpPaymentId` único.
4. **Idempotencia en Checkout:** Soportar cabecera `Idempotency-Key` + coalescing en vuelo + bloqueo síncrono (`useRef`) en frontend para impedir órdenes o cobros duplicados ante múltiples clics.
5. **RBAC estricto:** El registro público crea únicamente cuentas `CUSTOMER`. Solo un `ADMIN` autenticado puede gestionar administradores, catálogo, pedidos (`/api/admin/orders`) y configuración (`/api/admin/settings`).
6. **Privacidad de pedidos:** `Mis Pedidos` exige JWT válido + `emailVerified = true`. Los tokens OTP y de reset se almacenan **hasheados** en `auth_tokens`. Las vistas post-checkout jamás mutan la base de datos.
7. **Sin almacenamiento local:** Las imágenes de productos viven exclusivamente en Cloudflare R2.
8. **Calidad, cero `any` y cero duplicidad:** Código limpio, tipado estricto (prohibido `any`), validación Zod en entradas y JSDoc breve explicando el *porqué* cuando aporte valor.

---

## 3. Comandos de Verificación
Antes de dar por terminada cualquier historia de usuario, escribir/actualizar tests unitarios (happy path, errores y casos extremos/seguridad) y ejecutar:
- Backend: `npm --prefix backend run test`, `npm --prefix backend run typecheck`, `npm --prefix backend run lint`, `npm --prefix backend run build`
- Frontend: `npm --prefix frontend run typecheck`, `npm --prefix frontend run lint`, `npm --prefix frontend run build`
- Base de datos (Docker local en puerto `5433`):
  - `docker compose up -d`
  - `npm --prefix backend run prisma:deploy`
  - `npm --prefix backend run prisma:seed`

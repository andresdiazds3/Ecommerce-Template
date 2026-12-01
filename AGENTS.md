# AGENTS.md — Horizon Commerce Core

Guía operativa para asistentes de IA y desarrolladores que trabajen en este repositorio.
Lee `docs/PROJECT_CONTEXT.md` antes de implementar nuevas historias de usuario para respetar el alcance congelado y el avance actual.

---

## 1. Arquitectura y Reglas de Código

### Backend (`backend/`)
- **Estilo:** Modular por dominio en `src/modules/<modulo>/` con capas internas:
  - `*.dto.ts`: Esquemas Zod y tipos inferidos (`z.infer`).
  - `*.repository.ts`: Único punto que accede a Prisma. Sus métodos deben aceptar `tx?: DbClient` para participar en transacciones ACID (`prisma.$transaction`).
  - `*.service.ts`: Lógica de negocio pura con **inyección de dependencias por constructor** (repositorios + providers).
  - `*.controller.ts`: Solo traducción HTTP (`req` / `res`), sin lógica de negocio.
  - `*.container.ts`: Ensamblado manual de dependencias.
  - `*.routes.ts`: Registro de rutas + middlewares (`authMiddleware`, `requireRole`, `validate`, `rateLimit`).
- **Providers (`src/shared/providers/`):** Toda integración externa (correo `IEmailProvider`, almacenamiento `IStorageProvider` en Cloudflare R2, pagos Mercado Pago) debe implementarse detrás de una interfaz TypeScript.
- **Errores:** Usar `AppError` (`src/shared/errors/AppError.ts`) y delegar al `errorHandler` centralizado.

### Frontend (`frontend/`)
- **Estilo:** *Feature-Based* en `src/features/<feature>/` (`api/`, `components/`, `dto/`, `pages/`, `store/`).
- **HTTP:** Usar siempre `httpClient` (`src/shared/api/httpClient.ts`). No instanciar `axios` suelto ni hardcodear URLs.
- **Estilos:** Tailwind CSS v4 *mobile-first* (desde 360 px sin scroll horizontal). Tokens de marca en `src/index.css` y configuración comercial en `src/config/store.config.ts`.
- **Rutas y Guardias:** Definir rutas en `src/app/router.tsx` y protegerlas con `ProtectedRoute` / `AdminRoute` en `src/app/guards/`.

---

## 2. Reglas Críticas de Seguridad e Integridad (No Negociables)
1. **Precios en COP (`Int`):** Todos los montos están en pesos colombianos enteros. El cálculo de totales, descuentos y envío en checkout se ejecuta **100% en el backend** contra PostgreSQL.
2. **Stock ACID:** El descuento o reserva de inventario usa `prisma.$transaction` con condición atómica `stock >= quantity` respaldada por `CHECK (stock >= 0)`.
3. **Webhooks Mercado Pago:** Validar firma HMAC-SHA256 (`x-signature`) con `crypto.timingSafeEqual`, consultar `GET /v1/payments/{id}` y garantizar idempotencia con `WebhookEvent.mpPaymentId` único.
4. **RBAC estricto:** El registro público crea únicamente cuentas `CUSTOMER`. Solo un `ADMIN` autenticado puede crear o desactivar otros `ADMIN`.
5. **Privacidad de pedidos:** `Mis Pedidos` exige JWT válido + `emailVerified = true`. Los tokens OTP y de reset se almacenan **hasheados (SHA-256)** en `auth_tokens`.
6. **Sin almacenamiento local:** Las imágenes de productos viven exclusivamente en Cloudflare R2.
7. **Calidad y cero duplicidad:** Código limpio, funciones cortas, validación Zod en entradas y comentarios/JSDoc breves explicando el *porqué* cuando aporte valor.

---

## 3. Comandos de Verificación
Antes de dar por terminada cualquier historia de usuario, escribir/actualizar tests unitarios (happy path, errores y casos extremos/seguridad) y ejecutar:
- Backend: `npm --prefix backend run test`, `npm --prefix backend run typecheck`, `npm --prefix backend run lint`, `npm --prefix backend run build`
- Frontend: `npm --prefix frontend run typecheck`, `npm --prefix frontend run lint`, `npm --prefix frontend run build`
- Base de datos (Docker local en puerto `5433`):
  - `docker compose up -d`
  - `npm --prefix backend run prisma:deploy`
  - `npm --prefix backend run prisma:seed`

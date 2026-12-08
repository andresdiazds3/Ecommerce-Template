# Horizon Commerce Core — Contexto y Progreso del Proyecto

- **Código interno:** `HZ-EC-2026-001` (Project Charter) / `HZ-EC-2026-002` (SRS & Backlog)
- **Inicio:** 30 de noviembre de 2026 — **Meta MVP:** 14 días calendario (4 Sprints, 25 HUs, 72 SP, 103 h)
- **Infraestructura local:** PostgreSQL 16 en Docker (`127.0.0.1:5433 -> 5432`), API Express (`:4000`), Frontend Vite (`:5173`).

---

## Decisiones de Alcance Congeladas
1. **Frontend por comercio:** Se construye una tienda de referencia completa (incluyendo `/nosotros` — *Nuestra Historia*) reutilizando el 100% del backend por cliente y personalizando el frontend por marca.
2. **Descuentos simples:** Porcentaje (1–99%) o precio promocional directo por producto con interruptor `isOnSale` en 1 clic. Sin cupones complejos en MVP.
3. **Guest Checkout + `Mis Pedidos`:** Se puede comprar sin cuenta. Al registrarse y verificar el correo (OTP/enlace 15 min), se vinculan automáticamente las compras previas con ese `customerEmail` (lowercase).
4. **Embudo de pago configurable desde `/admin/configuracion` (`store_settings`):**
   - **Mercado Pago Checkout Pro (Orders API `/v1/orders`):** Pago online con **reserva atómica temporal de stock de 10 min (`PT10M`)**, liberación instantánea (`0 s`) si el mismo comprador reintenta, anulación de links previos (`POST /v1/orders/{id}/cancel`), limpiador automático de reservas vencidas, Webhook HMAC-SHA256 (`GET /v1/orders/{id}`) + idempotencia y `PAID_OUT_OF_STOCK` únicamente como red de seguridad ante pagos asíncronos tardíos.
   - **Transferencia Bancaria + WhatsApp:** Orden `PENDING_TRANSFER` con reserva atómica de stock; no se exponen datos bancarios en `.env` ni frontend. El comprador registra su WhatsApp (`+57`) y el admin lo contacta en 1 clic (`https://wa.me/{tel}?text={mensaje}`, < 5 s) usando la plantilla configurable en `/admin/configuracion`.
   - **Pago Contraentrega (`CASH_ON_DELIVERY`):** Opcional y activable mediante interruptor desde `/admin/configuracion`; reserva stock atómicamente en estado `PENDING`.
5. **Envíos dinámicos en PostgreSQL (`StoreSettings` — 10 entidades en total):** El comercio configura desde `/admin/configuracion` su ciudad sede, modalidad de envío (`FLAT_NATIONAL`, `LOCAL_AND_NATIONAL` por ciudad sede sin tildes/mayúsculas, o `FREE_ALL`), umbral de envío gratis en COP (`0` = desactivado) y métodos de pago activos (siempre mínimo 1).
6. **Gobernanza Admin:** Primer `ADMIN` vía `prisma/seed.ts`. Creación/desactivación posterior solo por otro `ADMIN` autenticado (impidiendo desactivar el último admin activo).
7. **Correos transaccionales (Amazon SES v2 / `IEmailProvider`):** Verificación OTP, recuperación de contraseña, confirmación de compra al comprador para cualquier método (Mercado Pago al acreditar `PAID`; Transferencia y Contraentrega al crear el pedido con plantillas editables desde `/admin/configuracion`) y alerta opcional al correo principal del dueño (`orderNotificationEmail`). No se reenvían correos al marcar pagos/entregas posteriores de transferencia o contraentrega.

---

## Estado del Backlog (4 Sprints)

### Sprint 1 (30 Nov – 02 Dic | Días 1–3)
- [x] **HU-01** *(D1)* — Monorepo/estructura `backend` y `frontend`, validación `.env` con Zod, `GET /health`, CI/Dependabot.
- [x] **HU-02** *(D1)* — Esquema PostgreSQL 16 con Prisma 7 (9 entidades en COP), `CHECK (stock >= 0)`, Docker y `seed.ts`.
- [x] **HU-03** *(D2)* — Autenticación JWT por roles (`CUSTOMER`/`ADMIN`), registro público solo `CUSTOMER`, verificación de correo OTP (15 min) y middlewares RBAC + pantallas Auth.
- [x] **HU-04** *(D2)* — Recuperación segura de contraseña (`forgot-password` anti-enumeración, `reset-password` token 30 min hasheado un solo uso) + UI Forgot/Reset.
- [x] **HU-05** *(D3)* — Creación y gestión exclusiva de usuarios `ADMIN` (`/api/admin/users` + `AdminUsersPage`).
- [x] **HU-06** *(D3)* — CRUD administrativo de categorías (`/api/admin/categories` + `AdminCategoriesPage`).

### Sprint 2 (03 Dic – 06 Dic | Días 4–7)
- [x] **HU-07** *(D4)* — CRUD de productos, variantes (`color`/`size`/`label`/`sku`) e inventario (`/api/admin/products` + `AdminProductsPage`).
- [x] **HU-08** *(D4)* — Descuentos simples por producto + `calculateEffectivePrice()` (`PATCH /api/admin/products/:id/discount` + interruptor 1-clic `isOnSale`).
- [x] **HU-09** *(D5)* — Subida y borrado de imágenes en Cloudflare R2 (`IStorageProvider`, `R2StorageProvider`, optimización WebP con `sharp` y galería admin).
- [x] **HU-10** *(D5–D6)* — Escaparate público responsive, filtros y buscador (`GET /api/products`, `HomePage` editorial, `CatalogPage` y swatches interactivos).
- [x] **HU-11** *(D6)* — Detalle de producto con galería sincronizada por color y selector de variantes (`ProductDetailPage`, `/producto/:slug`).
- [x] **HU-12** *(D6)* — Apartado institucional `/nosotros` (*Nuestra Historia*, `AboutPage`).
- [x] **HU-13** *(D7)* — Carrito persistente (Zustand + `localStorage`) con descuentos, envío estimado, `CartDrawer` y `/carrito`.
- [x] **HU-14** *(D7)* — Portal `Mis Pedidos` (`/api/orders/me` + `MyOrdersPage`) con vinculación automática de compras de invitado.

### Sprint 3 (07 Dic – 10 Dic | Días 8–11)
- [x] **HU-15** *(D8)* — Checkout server-side, reserva atómica temporal (`PT10M`) y orden Mercado Pago Checkout Pro vía **Orders API (`POST /v1/orders`)** (`/api/checkout/quote`, `/api/checkout/mercadopago`, `IPaymentProvider` + `CheckoutPage` con Meta Astryx).
- [x] **HU-16** *(D8–D9)* — Webhooks Mercado Pago (`/api/webhooks/mercadopago`) con validación HMAC-SHA256 (`timingSafeEqual`), anti-replay, consulta servidor-a-servidor (`GET /v1/orders/{id}` / `GET /v1/payments/{id}`), idempotencia ACID en `WebhookEvent` y confirmación/restauración de órdenes.
- [x] **HU-17** *(D9–D10)* — Descuento/reserva atómica de stock (`stock >= quantity`, `PT10M`, liberación automática) y red de seguridad `PAID_OUT_OF_STOCK`.
- [x] **HU-18** *(D10)* — Pantallas definitivas de resultado post-checkout (`CheckoutResultPage`: Success con animación / Pending / Failure) sin mutar DB y limpieza condicional del carrito.
- [x] **HU-19** *(D10–D11)* — Checkout por transferencia bancaria (`/api/checkout/bank-transfer`, orden `PENDING_TRANSFER`, reserva atómica de stock) + módulo `store_settings` (`/admin/configuracion` con envíos por zona, umbral gratis y Pago Contraentrega `/api/checkout/cash-on-delivery`).
- [x] **HU-20** *(D11)* — Panel admin de gestión y filtrado de pedidos (`/api/admin/orders` + `AdminOrdersPage` con KPIs, búsqueda, filtros y detalle con trazabilidad de webhooks).
- [x] **HU-21** *(D11)* — Botón `Contactar por WhatsApp` en 1 clic con mensaje dinámico (`buildAdminWhatsAppUrl` usando plantilla configurable o mensaje contextual por estado).

### Sprint 4 (11 Dic – 13 Dic | Días 12–14)
- [x] **HU-22** *(D12)* — Aprobación de transferencias, ciclo logístico (`PATCH /api/admin/orders/:id/status`), notas internas y restauración atómica de inventario al cancelar.
- [ ] **HU-23** *(D12–D13)* — Despliegue Fase 1 (Cloudflare Pages + R2 + `api.dominio.com` DNS).
- [ ] **HU-24** *(D13)* — Backups diarios cifrados en R2 (`7d/4s/3m`) y simulacro `pg_restore` < 15 min.
- [ ] **HU-25** *(D14)* — Monitoreo 24/7 (`/health` cada 3 min), SEO técnico y certificación E2E.

---

## Requerimientos de Referencia Rápida
- **RF-01..RF-21:** Identidad (`RF-01`), Catálogo/Detalle (`RF-02..03`), Descuentos (`RF-04, RF-18`), Carrito (`RF-05`), Auth/OTP/Reset/Mis Pedidos (`RF-06..09`), Checkout server-side/MP/Webhooks/Out-of-stock (`RF-10..13`), Transferencia/WhatsApp (`RF-14..15`), Admin/R2/Pedidos (`RF-16..20`), Correos acotados (`RF-21`).
- **RNF-01..RNF-09:** LCP < 2s (`RNF-01`), RBAC/Seguridad (`RNF-02`), ACID PostgreSQL (`RNF-03`), Backups R2 (`RNF-04`), Uptime 24/7 (`RNF-05`), Portabilidad Fase 1 $\rightarrow$ 2 (`RNF-06`), Prisma Migrate (`RNF-07`), Modularidad (`RNF-08`), Mobile-first 360px+ & SEO (`RNF-09`).

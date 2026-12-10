# Horizon Commerce Core

Plataforma de comercio electrónico modular con **backend 100% reutilizable**, escaparate adaptable por marca de estética monocromática editorial, **triple embudo de pago configurable** (**Mercado Pago Checkout Pro Orders API**, **Transferencia Bancaria + WhatsApp** y **Pago Contraentrega**), inventario con garantías **ACID** en PostgreSQL y arquitectura de despliegue portable (**Cloudflare Pages + R2 + Railway/Docker**).

---

## Características Principales

### Escaparate Público (Mobile-First 360px+)
- **Portada insignia:** Hero full-bleed en negro puro con monograma geométrico animado y transición *sticky overlay* hacia el catálogo.
- **Catálogo y Ofertas:** Búsqueda con debounce, filtros por categoría, ordenamiento, filtro dedicado de ofertas (`?onSale=true`), tarjetas editoriales con swatches de color interactivos y paginación.
- **Detalle de producto:** Galería sincronizada por color de variante, selector de tallas/colores, precios dinámicos en **COP** (pesos colombianos enteros sin decimales) y disponibilidad en tiempo real.
- **Carrito persistente y Guest Checkout:** Carrito en Zustand + `localStorage` con `CartDrawer` y `/carrito`. Permite comprar sin crear cuenta; al registrarse y verificar el correo (OTP 15 min), se vinculan automáticamente los pedidos previos en **Mis Pedidos**.
- **Nuestra Historia (`/nosotros`):** Página institucional parametrizable desde `store.config.ts`.

### Embudo de Pago y Reglas de Negocio (100% Server-Side)
- **Mercado Pago Checkout Pro (Orders API `/v1/orders`):**
  - Reserva atómica temporal de inventario por **10 minutos (`PT10M`)**, liberación instantánea al reintentar el mismo comprador, anulación automática de enlaces anteriores y limpieza perezosa de reservas vencidas compatible con entornos Serverless/PaaS.
  - Webhooks (`/api/webhooks/mercadopago`) con verificación **HMAC-SHA256** (`crypto.timingSafeEqual`), ventana anti-replay, confirmación servidor-a-servidor (`GET /v1/orders/{id}`), idempotencia en `WebhookEvent` y red de seguridad `PAID_OUT_OF_STOCK`.
- **Transferencia Bancaria + WhatsApp:** Crea orden `PENDING_TRANSFER` con reserva atómica de stock y permite al administrador contactar al cliente en **1 clic** vía WhatsApp (`+57`) con plantilla editable.
- **Pago Contraentrega (`CASH_ON_DELIVERY`):** Activable/desactivable desde `/admin/configuracion` con reserva atómica de inventario.
- **Idempotencia en Checkout:** Cabecera `Idempotency-Key`, *in-flight coalescing* y bloqueo síncrono en frontend para evitar cobros o pedidos duplicados.

### Panel Administrativo (`/admin`)
- **RBAC estricto:** Registro público restringido exclusivamente a `CUSTOMER`. Gestión de cuentas `ADMIN` únicamente por otro administrador autenticado.
- **Productos, Variantes e Inventario:** CRUD completo, variantes con SKU único, precio propio opcional, control de stock atómico (`CHECK (stock >= 0)`), descuentos por porcentaje o precio promocional (globales o por variante) con interruptor rápido `isOnSale`.
- **Multimedia en Cloudflare R2:** Subida de imágenes optimizadas automáticamente a **WebP** con `sharp` y asociación por color.
- **Gestión de Pedidos:** KPIs filtrables, búsqueda, trazabilidad de pagos, contacto directo por WhatsApp, ciclo logístico (`PAID → PREPARING → SHIPPED → DELIVERED`) y restauración atómica de stock al cancelar.
- **Configuración Dinámica (`/admin/configuracion`):** Nombre de tienda, ciudad sede, tarifas de envío (`FLAT_NATIONAL`, `LOCAL_AND_NATIONAL`, `FREE_ALL`), umbral de envío gratis, control de inventario, métodos de pago activos, plantillas de mensajes y correo de notificaciones.

---

## Stack Tecnológico

### Backend (`backend/`)
- **Runtime & HTTP:** Node.js, TypeScript estricto, Express, Helmet, CORS, `express-rate-limit`, Morgan.
- **Datos & Validación:** PostgreSQL 16, Prisma 7 (transacciones ACID), Zod.
- **Seguridad & Auth:** JWT (`jsonwebtoken`), `bcryptjs`, tokens OTP y de recuperación hasheados, sanitización de logs (`CWE-117`).
- **Providers Desacoplados (`src/shared/providers/`):**
  - **Pagos (`IPaymentProvider`):** Mercado Pago Orders API (`/v1/orders`).
  - **Almacenamiento (`IStorageProvider`):** Cloudflare R2 (`@aws-sdk/client-s3`) + `multer` + `sharp` (WebP).
  - **Correos (`IEmailProvider`):** Amazon SES v2 (`@aws-sdk/client-sesv2`) / Console en desarrollo.
- **Calidad & Testing:** Vitest, ESLint (`typescript-eslint`).

### Frontend (`frontend/`)
- **Core:** React 19, TypeScript estricto, Vite, React Router DOM.
- **UI & Estilos:** **Meta Astryx (`@astryxdesign/core`)**, Tailwind CSS v4 (*mobile-first*), Lucide Icons, identidad monocromática personalizada en `src/index.css`.
- **Estado & Red:** Zustand, Axios (`httpClient` con interceptores JWT), Zod.

---

## Arquitectura del Repositorio

```text
.
├── backend/
│   ├── prisma/                       # schema.prisma, migraciones SQL y seed.ts
│   ├── src/
│   │   ├── config/                   # Validación de variables de entorno con Zod
│   │   ├── shared/                   # db, errors (AppError), middlewares, providers (R2, MP, SES), utils
│   │   └── modules/                  # Dominios modulares (*.dto, *.repository, *.service, *.controller, *.container, *.routes)
│   │       ├── admin-users/
│   │       ├── auth/
│   │       ├── categories/
│   │       ├── health/
│   │       ├── orders/
│   │       ├── products/
│   │       ├── store-settings/
│   │       └── webhooks/
│   ├── Dockerfile
│   └── railway.json
├── frontend/
│   ├── public/                       # Logo, favicon, robots.txt, sitemap.xml
│   └── src/
│       ├── app/                      # router.tsx y guards (ProtectedRoute, AdminRoute)
│       ├── config/                   # store.config.ts (identidad de marca)
│       ├── layouts/                  # StoreLayout, AdminLayout, AuthLayout
│       ├── shared/                   # httpClient, componentes UI (BrandMark, HorizonMarkSvg, StatusTag), utils
│       └── features/                 # about, admin, auth, cart, catalog, checkout, orders
├── docs/                             # Contexto de proyecto y progreso (PROJECT_CONTEXT.md)
├── docker-compose.yml                # PostgreSQL 16 local (puerto 5433)
└── AGENTS.md                         # Convenciones de arquitectura y seguridad
```

---

## Inicio Rápido en Local

### Requisitos previos
- **Node.js** 20+
- **Docker** y **Docker Compose** (para PostgreSQL 16 local)

### 1. Levantar la base de datos local
```bash
docker compose up -d
```
PostgreSQL 16 quedará disponible en `127.0.0.1:5433`.

### 2. Configurar variables de entorno
Copia los archivos de ejemplo y completa tus credenciales locales:
```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

### 3. Instalar dependencias, migrar y sembrar datos iniciales
```bash
npm --prefix backend install
npm --prefix backend run prisma:deploy
npm --prefix backend run prisma:seed

npm --prefix frontend install
```

### 4. Ejecutar en modo desarrollo
En terminales separadas:
```bash
# Backend API (http://localhost:4000)
npm --prefix backend run dev

# Frontend SPA (http://localhost:5173)
npm --prefix frontend run dev
```

---

## Comandos de Verificación

### Backend
```bash
npm --prefix backend run test
npm --prefix backend run typecheck
npm --prefix backend run lint
npm --prefix backend run build
```

### Frontend
```bash
npm --prefix frontend run typecheck
npm --prefix frontend run lint
npm --prefix frontend run build
```

---

## Despliegue en Producción

### Frontend — Cloudflare Pages
- **Root directory:** `frontend`
- **Build command:** `npm run build`
- **Build output directory:** `dist`
- **Variables de entorno:** `VITE_API_URL`, `VITE_STORE_NAME`, `VITE_STORE_WHATSAPP`, `VITE_STORE_CITY`

### Backend — Railway / Docker
- Empaquetado mediante `backend/Dockerfile` y `backend/railway.json`.
- Ejecuta automáticamente migraciones Prisma (`prisma migrate deploy`) y expone `GET /health` para monitoreo continuo.
- Las imágenes de catálogo se almacenan exclusivamente en **Cloudflare R2** (sin disco local efímero).

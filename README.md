# Horizon Commerce Core

Plantilla base de comercio electrónico modular con backend 100% reutilizable, escaparate adaptable por marca, doble embudo de conversión (**Mercado Pago Checkout Pro + Transferencia Bancaria con cierre asistido por WhatsApp**) y arquitectura de despliegue portable (**Fase 1: Cloudflare Pages/R2 + PaaS** $\rightarrow$ **Fase 2: VPS Docker multi-cliente**).

---

## Stack Tecnológico y Dependencias

El repositorio mantiene `backend/` y `frontend/` como aplicaciones autocontenidas para simplificar los builds independientes en **Cloudflare Pages** (frontend) y **Railway / Render / Docker** (backend).

### Backend (`backend/package.json`)

| Dependencia | Tipo | Propósito |
| :--- | :--- | :--- |
| `express` | Producción | Framework HTTP para la API REST y recepción de Webhooks. |
| `cors` | Producción | Control de orígenes permitidos (Cloudflare Pages / desarrollo local). |
| `helmet` | Producción | Cabeceras HTTP de seguridad estándar. |
| `express-rate-limit` | Producción | Protección contra fuerza bruta en login, registro y recuperación de contraseña. |
| `morgan` | Producción | Registro (logging) de peticiones HTTP. |
| `dotenv` | Producción | Carga de variables de entorno desde `.env` en local. |
| `zod` | Producción | Validación estricta de variables de entorno y DTOs (`body`, `params`, `query`). |
| `@prisma/client` | Producción | Cliente ORM tipado para PostgreSQL 16 con soporte de transacciones ACID. |
| `jsonwebtoken` | Producción | Emisión y verificación de tokens JWT para sesiones `CUSTOMER` y `ADMIN`. |
| `bcryptjs` | Producción | Hashing seguro de contraseñas. |
| `mercadopago` | Producción | SDK oficial para Checkout Pro y consulta oficial de pagos (`GET /v1/payments/{id}`). |
| `@aws-sdk/client-s3` | Producción | Cliente compatible con S3 para gestión multimedia en **Cloudflare R2**. |
| `multer` | Producción | Recepción en memoria de imágenes (`multipart/form-data`) antes de validar y subir a R2. |
| `prisma` | Desarrollo | CLI de migraciones (`prisma migrate dev / deploy`) y generación del cliente. |
| `typescript` / `tsx` | Desarrollo | Compilación estricta y ejecución en caliente en desarrollo. |
| `eslint` / `typescript-eslint` | Desarrollo | Linter y reglas estáticas de calidad de código. |

> **Nota sobre correos:** El cliente de correo (Resend / SMTP / Brevo) se integrará posteriormente a través de la interfaz `IEmailProvider` en `backend/src/shared/providers/email/` sin modificar la lógica de negocio.

---

### Frontend (`frontend/package.json`)

| Dependencia | Tipo | Propósito |
| :--- | :--- | :--- |
| `react` / `react-dom` | Producción | Librería principal de interfaz de usuario SPA. |
| `react-router-dom` | Producción | Enrutamiento del escaparate, cuentas de cliente y panel administrativo. |
| `zustand` | Producción | Estado global ligero (carrito persistente en `localStorage` y sesión JWT). |
| `axios` | Producción | Cliente HTTP con interceptores para inyectar JWT y gestionar respuestas `401`. |
| `zod` | Producción | Validación de formularios en cliente (checkout, WhatsApp `+57`, auth, admin). |
| `lucide-react` | Producción | Íconos SVG ligeros para escaparate y panel admin. |
| `vite` / `@vitejs/plugin-react` | Desarrollo | Bundler rápido para compilar activos estáticos hacia Cloudflare Pages. |
| `tailwindcss` / `@tailwindcss/vite` | Desarrollo | Tailwind CSS v4 para diseño responsive *mobile-first*. |
| `typescript` / `@types/*` | Desarrollo | Tipado estricto de componentes, DTOs y estado. |
| `eslint` + plugins React/TS | Desarrollo | Linter para React Hooks, Fast Refresh y TypeScript. |

---

## Arquitectura del Backend

El backend sigue una **Arquitectura Modular por Dominio con Capas Internas e Inyección de Dependencias Manual (Constructor Injection)**.

```text
backend/
├── prisma/
│   ├── migrations/                   # Historial de migraciones SQL versionado en Git
│   ├── schema.prisma                 # Esquema relacional PostgreSQL 16 (ACID, stock >= 0)
│   └── seed.ts                       # Creación controlada del primer ADMIN y datos iniciales
└── src/
    ├── config/                       # Validación y tipado de variables de entorno (.env con Zod)
    ├── shared/                       # Código transversal e infraestructura desacoplada
    │   ├── db/                       # Singleton de PrismaClient y tipo DbClient (transacciones)
    │   ├── errors/                   # Clase AppError y errores HTTP estandarizados
    │   ├── middlewares/              # auth (JWT), requireRole (RBAC), validate (Zod), rateLimit, errorHandler
    │   ├── providers/                # Adaptadores hacia servicios externos detrás de interfaces
    │   │   ├── email/                # Contrato IEmailProvider + implementación concreta (Console / Resend / SMTP)
    │   │   ├── storage/              # Contrato IStorageProvider + implementación Cloudflare R2
    │   │   └── payments/             # Integración Mercado Pago (Checkout Pro y consulta de pagos)
    │   └── utils/                    # Funciones puras (calculateEffectivePrice, HMAC-SHA256, slugs)
    └── modules/                      # Dominios de negocio autocontenidos
        ├── health/                   # Endpoint GET /health para monitoreo 24/7
        ├── auth/                     # Registro CUSTOMER, OTP email, Login, Forgot/Reset Password
        ├── admin-users/              # Creación y desactivación exclusiva de administradores
        ├── categories/               # CRUD de categorías con slug único y soft-deactivate
        ├── products/                 # Productos, variantes, stock, descuentos simples e imágenes R2
        ├── orders/                   # Checkout MP, Transferencia Bancaria, Mis Pedidos y gestión Admin
        └── webhooks/                 # Receptor Mercado Pago con firma HMAC-SHA256 e idempotencia
```

### Estructura interna de cada módulo (`src/modules/<modulo>/`)

Cada módulo encapsula sus propias capas:

* **`*.dto.ts`:** Esquemas Zod de entrada/salida y tipos TypeScript inferidos (`z.infer`).
* **`*.repository.ts`:** Único punto que consulta PostgreSQL vía Prisma. Sus métodos aceptan un parámetro opcional `tx?: Prisma.TransactionClient` para participar en transacciones ACID (`prisma.$transaction`).
* **`*.service.ts`:** Lógica de negocio pura (reglas de stock, recálculo server-side, máquina de estados). Recibe sus `repositories` y `providers` por constructor (Inyección de Dependencias).
* **`*.controller.ts`:** Traduce peticiones HTTP (`req`) hacia el `service` y devuelve respuestas JSON (`res`). No contiene lógica de negocio.
* **`*.container.ts`:** Ensambla e inyecta las dependencias reales del módulo (repositorios + providers $\rightarrow$ service $\rightarrow$ controller).
* **`*.routes.ts`:** Registra endpoints en Express conectando middlewares (`auth`, `requireRole`, `validate`) y el `controller`.

### ¿Cómo funcionan `providers/` y la Inyección de Dependencias?

Un **provider** es una capa adaptadora que aísla un servicio externo (correo, Cloudflare R2, Mercado Pago) detrás de una **interfaz TypeScript**. Así el negocio nunca depende de una librería concreta:

```ts
// 1. Contrato en shared/providers/email/email.interface.ts
export interface IEmailProvider {
  sendVerificationOtp(to: string, otp: string): Promise<void>;
  sendPasswordReset(to: string, resetUrl: string): Promise<void>;
  sendOrderConfirmation(to: string, orderSummary: OrderEmailData): Promise<void>;
}

// 2. Implementación temporal (Console) o real (Resend / SMTP)
export class ConsoleEmailProvider implements IEmailProvider {
  async sendVerificationOtp(to: string, otp: string) {
    console.log(`[EMAIL DEV] OTP para ${to}: ${otp}`);
  }
  // ...
}

// 3. El servicio solo conoce la interfaz (Inyección por constructor)
export class AuthService {
  constructor(
    private readonly authRepo: AuthRepository,
    private readonly emailProvider: IEmailProvider
  ) {}
}
```

Cuando elijas el cliente de correo definitivo, solo creas una nueva clase que implemente `IEmailProvider` y cambias una sola línea en el `container`.

---

## Arquitectura del Frontend

El frontend sigue una arquitectura **Feature-Based**, diseñada para reutilizar toda la lógica de comercio y facilitar la personalización visual por cada cliente de Horizon.

```text
frontend/
├── public/                           # Activos estáticos públicos (favicon, robots.txt, OG image)
└── src/
    ├── app/                          # Núcleo de la aplicación y enrutamiento
    │   └── guards/                   # ProtectedRoute (sesión verificada) y AdminRoute (rol ADMIN)
    ├── config/                       # Configuración central de marca (nombre, WhatsApp, bancos, envíos, SEO)
    ├── layouts/                      # Marcos visuales persistentes (StoreLayout, AuthLayout, AdminLayout)
    ├── shared/                       # Elementos reutilizables entre todas las features
    │   ├── api/                      # Cliente Axios configurado + interceptores JWT
    │   ├── components/
    │   │   └── ui/                   # Componentes base (Button, Input, Modal, Badge, Spinner)
    │   ├── hooks/                    # Custom hooks genéricos (debounce, media queries, etc.)
    │   ├── types/                    # Tipos globales (PaginatedResponse, ApiError)
    │   └── utils/                    # formatCurrency (COP), calculateEffectivePrice, buildWhatsAppOrderLink
    └── features/                     # Módulos funcionales autocontenidos
        ├── auth/                     # api/, components/, dto/, pages/ (Login, Register, Verify, Reset), store/
        ├── catalog/                  # api/, components/ (ProductCard, Gallery), dto/, pages/ (Home, Catalog, Detail)
        ├── about/                    # pages/ (AboutUsPage: "Nuestra Historia / Sobre Nosotros")
        ├── cart/                     # components/ (CartDrawer), pages/ (CartPage), store/ (Zustand + localStorage)
        ├── checkout/                 # api/, components/, dto/, pages/ (CheckoutPage, CheckoutResultPage)
        ├── orders/                   # api/, components/, dto/, pages/ (MyOrdersPage con historial guest vinculado)
        └── admin/                    # Panel administrativo privado por sub-dominios
            ├── categories/           # CRUD de categorías
            ├── products/             # CRUD de productos, variantes, descuentos 1 clic e ImageUploader (R2)
            ├── orders/               # Listado, filtros, OrderDetailDrawer y botón "Contactar por WhatsApp"
            └── users/                # Gestión exclusiva de cuentas ADMIN
```

### ¿Qué hace cada capa del Frontend?

* **`app/` y `app/guards/`:** Centralizan el árbol de rutas (`router.tsx`) y bloquean el acceso a pantallas privadas según el estado de sesión (`ProtectedRoute` para `/mis-pedidos`, `AdminRoute` para `/admin/*`).
* **`config/`:** Centraliza la identidad del comercio (nombre, teléfono WhatsApp, datos bancarios para transferencias y tarifas de envío) para instanciar nuevas tiendas sin tocar lógica.
* **`layouts/`:** Estructuras visuales compartidas (`StoreLayout` con Navbar, Footer y `CartDrawer`; `AdminLayout` con barra lateral; `AuthLayout` minimalista).
* **`shared/`:** Infraestructura UI y utilidades comunes (instancia Axios con JWT, componentes UI atómicos, formateador de pesos colombianos y constructor de enlace `https://wa.me/...`).
* **`features/`:** Cada funcionalidad de negocio agrupa sus propias llamadas HTTP (`api/`), validaciones/tipos (`dto/`), componentes visuales (`components/`), pantallas (`pages/`) y estado local (`store/`).

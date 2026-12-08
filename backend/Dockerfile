# ==========================================
# Horizon Commerce Core — Backend Dockerfile
# Multi-stage build listo para Railway (Fase 1) y VPS Docker (Fase 2)
# ==========================================

FROM node:26-slim AS builder

WORKDIR /app

# Dependencias de sistema mínimas para Prisma y sharp
RUN apt-get update -y \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci

COPY prisma ./prisma
COPY prisma.config.ts tsconfig.json ./
COPY src ./src

# Genera Prisma Client en src/generated/prisma y compila TypeScript a dist/
RUN npm run build

# ------------------------------------------
# Imagen final de ejecución
# ------------------------------------------
FROM node:26-slim AS runner

WORKDIR /app
ENV NODE_ENV=production

# openssl/ca-certificates para TLS (SES, R2, Mercado Pago) + postgresql-client para backups/restore (HU-24)
RUN apt-get update -y \
  && apt-get install -y --no-install-recommends openssl ca-certificates postgresql-client \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci && npm cache clean --force

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder /app/scripts ./scripts
COPY --from=builder /app/src/generated ./src/generated

# Ejecutar bajo usuario sin privilegios de root
RUN chown -R node:node /app
USER node

EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 4000) + '/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

# Aplica migraciones pendientes de Prisma y arranca la API
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/index.js"]

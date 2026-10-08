# Build a partir da RAIZ do monorepo:
#   docker build -f apps/api/Dockerfile .
FROM node:22-alpine AS base
RUN apk add --no-cache openssl && corepack enable
WORKDIR /app

# ── deps ─────────────────────────────────────────────────────────────
FROM base AS deps
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile

# ── build ────────────────────────────────────────────────────────────
FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/packages/shared/node_modules ./packages/shared/node_modules
COPY --from=deps /app/apps/api/node_modules ./apps/api/node_modules
COPY . .
RUN pnpm --filter @tech-radar/shared build \
 && pnpm --filter @tech-radar/api exec prisma generate \
 && pnpm --filter @tech-radar/api build

# ── runtime ──────────────────────────────────────────────────────────
FROM base AS runtime
ENV NODE_ENV=production
# Snapshot e chaveado por data UTC. Nao remover.
ENV TZ=UTC

# De `build`, nao de `deps`: e so no stage `build` que `prisma generate`
# roda, escrevendo o client gerado dentro de node_modules. Copiar de `deps`
# leva um node_modules sem o client, e o runtime falha com "did not
# initialize yet" (verificado).
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/packages/shared ./packages/shared
COPY --from=build /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=build /app/apps/api/dist ./apps/api/dist
COPY --from=build /app/apps/api/package.json ./apps/api/
COPY apps/api/prisma ./apps/api/prisma
# Curadoria: lida pelo comando de seed em runtime.
COPY data ./data
USER node

WORKDIR /app/apps/api
EXPOSE 3001

# Aplica migrations pendentes antes de subir. Idempotente.
CMD ["sh", "-c", "node node_modules/prisma/build/index.js migrate deploy && node dist/main.js"]

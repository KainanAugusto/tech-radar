# Build a partir da RAIZ do monorepo:
#   docker build -f apps/web/Dockerfile .
FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /app

# ── deps ─────────────────────────────────────────────────────────────
FROM base AS deps
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY packages/shared/package.json packages/shared/
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile

# ── build ────────────────────────────────────────────────────────────
FROM base AS build
# Next.js embute NEXT_PUBLIC_* no bundle em BUILD TIME. Passar isto
# so como env de runtime nao funciona — o browser recebe undefined.
ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_PORTFOLIO_BASE_PATH=""
ENV NEXT_PUBLIC_PORTFOLIO_BASE_PATH=$NEXT_PUBLIC_PORTFOLIO_BASE_PATH

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/packages/shared/node_modules ./packages/shared/node_modules
COPY --from=deps /app/apps/web/node_modules ./apps/web/node_modules
COPY . .
RUN pnpm --filter @tech-radar/shared build \
 && pnpm --filter @tech-radar/web build

# ── runtime ──────────────────────────────────────────────────────────
# Sem output: 'standalone'. O file tracer do standalone (Turbopack, Next
# 16.3.1) poda node_modules/.pnpm/@swc+helpers*/.../esm por nao ver o
# require condicional que o runtime do Next faz pra interop ESM/CJS —
# builda ok, sobe e crasha em MODULE_NOT_FOUND (verificado). node_modules
# completo, igual ao Dockerfile da api, evita a classe inteira do bug.
FROM base AS runtime
ENV NODE_ENV=production
ENV TZ=UTC

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/packages/shared ./packages/shared
COPY --from=build /app/apps/web/node_modules ./apps/web/node_modules
COPY --from=build /app/apps/web/.next ./apps/web/.next
COPY --from=build /app/apps/web/public ./apps/web/public
COPY --from=build /app/apps/web/package.json ./apps/web/
COPY --from=build /app/apps/web/next.config.ts ./apps/web/
USER node

WORKDIR /app/apps/web
EXPOSE 3000
CMD ["node_modules/.bin/next", "start", "-p", "3000"]

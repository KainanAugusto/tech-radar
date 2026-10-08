import type { NextConfig } from 'next';

// Sem output: 'standalone' de proposito — ver apps/web/Dockerfile. O file
// tracer do standalone (Turbopack, Next 16.3.1) poda node_modules/.pnpm/
// @swc+helpers*/.../esm e o container sobe crashando em MODULE_NOT_FOUND
// (verificado). O Dockerfile copia node_modules completo em vez de confiar
// no bundle minimo do standalone.
const nextConfig: NextConfig =
  process.env.PORTFOLIO_DEMO === 'true'
    ? {
        output: 'export',
        basePath: process.env.NEXT_PUBLIC_PORTFOLIO_BASE_PATH ?? '',
        trailingSlash: true,
        poweredByHeader: false,
        images: { unoptimized: true },
        experimental: { cpus: 2 },
      }
    : {};

export default nextConfig;

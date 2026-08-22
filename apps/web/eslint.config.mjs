import nextConfig from 'eslint-config-next';

/**
 * `eslint-config-next` já publica flat config nativo (core-web-vitals +
 * typescript + ignores) — `FlatCompat` (o shim pra config legado) causava
 * "Converting circular structure to JSON" nesta versão via pnpm, provável
 * conflito de resolução de plugin num monorepo. Import direto evita o shim.
 */
const config = [...nextConfig];

export default config;

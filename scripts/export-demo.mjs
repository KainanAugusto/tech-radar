import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
function option(name) {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
}
const source = option('--snapshot');
const basePath = option('--base-path') ?? '/portfolio/tech-radar';
if (!source || (basePath !== '' && !/^\/(?:[a-zA-Z0-9_-]+\/?)+$/.test(basePath)) || basePath.endsWith('/')) {
  console.error(
    'Usage: pnpm demo:export --snapshot /absolute/public-snapshot.json [--base-path /portfolio/tech-radar]',
  );
  process.exit(1);
}
const snapshot = JSON.parse(await readFile(resolve(source), 'utf8'));
if (!snapshot.capturedAt || !Number.isFinite(Date.parse(snapshot.capturedAt)))
  throw new Error('Snapshot needs a valid capturedAt timestamp');
if (
  !Array.isArray(snapshot.repositories) ||
  !snapshot.details ||
  !snapshot.history ||
  !snapshot.stats ||
  !snapshot.trending
)
  throw new Error('Invalid Tech Radar public DTO snapshot');
// Compatibilidade com captures anteriores ao ajuste do mapper, sem recalcular scores.
for (const detail of [...snapshot.repositories, ...Object.values(snapshot.details)]) {
  if (!Array.isArray(detail.scoreComponents)) detail.scoreComponents = detail.scoreComponents?.components ?? [];
}
const dates = [...new Set(Object.values(snapshot.history).flatMap((h) => h.points.map((p) => p.date)))].sort();
snapshot.stats.collectionDays = dates.length;
snapshot.stats.historySpanDays = dates.length
  ? Math.floor((Date.parse(dates.at(-1)) - Date.parse(dates[0])) / 86400000) + 1
  : 0;
snapshot.stats.latestSnapshotAt = dates.at(-1) ? new Date(dates.at(-1)).toISOString() : null;

await mkdir(resolve(root, '.portfolio'), { recursive: true });
await mkdir(resolve(root, 'apps/web/public'), { recursive: true });
await writeFile(resolve(root, '.portfolio/snapshot.json'), JSON.stringify(snapshot));
await writeFile(resolve(root, 'apps/web/public/demo-repositories.json'), JSON.stringify(snapshot.repositories));
await writeFile(resolve(root, 'apps/web/public/demo-trending.json'), JSON.stringify(snapshot.trending));
const result = spawnSync('pnpm', ['--filter', '@tech-radar/web', 'build'], {
  cwd: root,
  stdio: 'inherit',
  env: {
    ...process.env,
    PORTFOLIO_DEMO: 'true',
    NEXT_PUBLIC_PORTFOLIO_DEMO: 'true',
    NEXT_PUBLIC_PORTFOLIO_BASE_PATH: basePath,
  },
});
if (result.status !== 0) process.exit(result.status ?? 1);
console.log('Static artifact: ' + resolve(root, 'apps/web/out'));

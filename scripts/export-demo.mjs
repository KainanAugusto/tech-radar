import { readFile, writeFile, mkdir, mkdtemp, symlink, cp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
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
// Static-only params belong to the exporter, never the live dynamic route.
// A temporary checkout keeps the live source and concurrent dev server intact.
const workspace = await mkdtemp(resolve(tmpdir(), 'tech-radar-demo-'));
try {
  const staged = spawnSync('rsync', ['-a', '--exclude=node_modules', '--exclude=.git', '--exclude=.next', '--exclude=out', '--exclude=.env*', `${root}/`, `${workspace}/`]);
  if (staged.status !== 0) throw new Error('Could not stage static export');
  for (const folder of ['', 'apps/web', 'packages/shared']) {
    await symlink(resolve(root, folder, 'node_modules'), resolve(workspace, folder, 'node_modules'));
  }
  const page = resolve(workspace, 'apps/web/src/app/repo/[owner]/[name]/page.tsx');
  await writeFile(page, (await readFile(page, 'utf8')) + `\nimport { readDemoSnapshot } from '@/lib/demo-snapshot';
export async function generateStaticParams() {
  return (await readDemoSnapshot()).repositories.map(({ owner, name }) => ({ owner, name }));
}\n`);
  // Webpack supports dependencies shared from the source checkout. Turbopack
  // rejects symlinks outside its temporary filesystem root.
  const result = spawnSync('pnpm', ['--filter', '@tech-radar/web', 'build', '--webpack'], {
    cwd: workspace,
    stdio: 'inherit',
    env: {
      ...process.env,
      PORTFOLIO_DEMO: 'true',
      NEXT_PUBLIC_PORTFOLIO_DEMO: 'true',
      NEXT_PUBLIC_PORTFOLIO_BASE_PATH: basePath,
    },
  });
  if (result.status !== 0) throw new Error('Static export build failed');
  await cp(resolve(workspace, 'apps/web/out'), resolve(root, 'apps/web/out'), { recursive: true });
} finally {
  await rm(workspace, { recursive: true, force: true });
}
console.log('Static artifact: ' + resolve(root, 'apps/web/out'));

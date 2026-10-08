const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const r = createRequire(path.resolve(__dirname, '../apps/api/package.json'));
const { PrismaClient } = r('@prisma/client');
const { AnalyticsService } = r('./dist/analytics/analytics.service.js');
const { RepositoriesService } = r('./dist/repositories/repositories.service.js');
const output = process.argv[2];
if (!output || !process.env.DATABASE_URL)
  throw new Error('Pass an output filename and DATABASE_URL for an existing database.');
const url = new URL(process.env.DATABASE_URL);
url.searchParams.set('options', '-c default_transaction_read_only=on');
const db = new PrismaClient({ datasources: { db: { url: url.toString() } } });
async function capture() {
  const analytics = new AnalyticsService(db),
    repos = new RepositoriesService(db);
  const stats = await analytics.getStats();
  const result = {
    capturedAt: new Date().toISOString(),
    dataAsOf: stats.latestSnapshotAt,
    source: 'Existing PostgreSQL, SELECT-only capture',
    stats,
    trending: { 7: await analytics.getTrending(7, 100), 30: await analytics.getTrending(30, 100) },
    gems: await analytics.getHiddenGems(50),
    languages: await analytics.getLanguages(),
    repositories: [],
    details: {},
    history: {},
  };
  const all = await db.repository.findMany({ select: { id: true, owner: true, name: true } });
  for (const row of all) {
    const fullName = row.owner + '/' + row.name;
    const detail = await repos.getDetail(row.owner, row.name);
    result.repositories.push(detail);
    result.details[fullName] = detail;
    const points = await db.snapshot.findMany({ where: { repositoryId: row.id }, orderBy: { date: 'asc' } });
    result.history[fullName] = {
      fullName,
      window: 365,
      points: points.map((s) => ({
        date: s.date.toISOString().slice(0, 10),
        stars: s.stars,
        forks: s.forks,
        contributors: s.contributors,
        openIssuesAndPrs: s.openIssuesAndPrs,
        source: s.source,
      })),
      hasBackfill: points.some((s) => s.source === 'BACKFILL'),
    };
  }
  fs.writeFileSync(path.resolve(output), JSON.stringify(result));
  console.log(
    `Captured ${all.length} repositories and ${stats.snapshotsTotal} snapshots; no collection jobs were started.`,
  );
}
capture()
  .catch(() => {
    console.error('Read-only capture failed. Check existing schema and local connection; no migrations are run.');
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());

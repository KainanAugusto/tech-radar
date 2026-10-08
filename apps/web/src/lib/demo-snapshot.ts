import 'server-only';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { LanguageStat, RepositoryDetail, RepositoryHistory, RepositorySummary, Stats } from '@tech-radar/shared';
export interface DemoSnapshot {
  capturedAt: string;
  dataAsOf: string;
  stats: Stats;
  trending: Record<string, RepositorySummary[]>;
  gems: RepositorySummary[];
  languages: LanguageStat[];
  repositories: RepositoryDetail[];
  details: Record<string, RepositoryDetail>;
  history: Record<string, RepositoryHistory>;
}
let cached: Promise<DemoSnapshot> | undefined;
export function readDemoSnapshot(): Promise<DemoSnapshot> {
  cached ??= readFile(resolve(process.cwd(), '../../.portfolio/snapshot.json'), 'utf8').then(
    (json) => JSON.parse(json) as DemoSnapshot,
  );
  return cached;
}

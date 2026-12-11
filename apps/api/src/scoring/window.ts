import { MS_PER_DAY, WINDOW_TOLERANCE_FACTOR, PARTIAL_MIN_DAYS, FULL_MIN_DAYS } from './constants';
import type { HistoryQuality, MetricKey, SnapshotInput } from './scoring.types';

export interface ResolvedWindow {
  beforeValue: number;
  afterValue: number;
  /** Dias reais entre os dois pontos — pode não ser exatamente `windowDays`. */
  actualDays: number;
}

/**
 * "Snapshot mais recente com ≥ N dias de idade", nunca `hoje - N` literal
 * (REGRAS-DE-NEGOCIO.md §3). Por métrica: um snapshot de backfill só tem `stars`
 * preenchido, então a janela de forks/contributors precisa ignorá-lo.
 *
 * Algoritmo (REGRAS-DE-NEGOCIO § 3):
 *   1. after = snapshot mais recente com a métrica não-null
 *   2. target = after.date - windowDays
 *   3. before = snapshot mais recente com a métrica não-null E date <= target
 *   4. sem `before` → null (repo novo demais para esta janela)
 *   5. actualDays = after.date - before.date
 *   6. actualDays > windowDays × 1.5 → null (gap grande demais para confiar)
 */
export function resolveWindow(snapshots: SnapshotInput[], windowDays: number, metric: MetricKey): ResolvedWindow | null {
  const withMetric = [...snapshots]
    .filter((s) => s[metric] !== null)
    .sort((a, b) => a.date.getTime() - b.date.getTime());

  if (withMetric.length === 0) return null;

  const after = withMetric[withMetric.length - 1]!;
  const targetMs = after.date.getTime() - windowDays * MS_PER_DAY;

  let before: SnapshotInput | undefined;
  for (let i = withMetric.length - 1; i >= 0; i--) {
    const candidate = withMetric[i]!;
    if (candidate.date.getTime() <= targetMs) {
      before = candidate;
      break;
    }
  }
  if (!before) return null;

  const actualDays = (after.date.getTime() - before.date.getTime()) / MS_PER_DAY;
  if (actualDays > windowDays * WINDOW_TOLERANCE_FACTOR) return null;

  return {
    beforeValue: before[metric] as number,
    afterValue: after[metric] as number,
    actualDays,
  };
}

/** Span entre o snapshot mais antigo e o mais recente — conta backfill. */
export function computeDaysTracked(snapshots: SnapshotInput[]): number {
  if (snapshots.length === 0) return 0;

  const dates = snapshots.map((s) => s.date.getTime());
  const min = Math.min(...dates);
  const max = Math.max(...dates);

  return Math.round((max - min) / MS_PER_DAY) + 1;
}

export function classifyHistoryQuality(daysTracked: number): HistoryQuality {
  if (daysTracked < PARTIAL_MIN_DAYS) return 'BUILDING';
  if (daysTracked < FULL_MIN_DAYS) return 'PARTIAL';
  return 'FULL';
}

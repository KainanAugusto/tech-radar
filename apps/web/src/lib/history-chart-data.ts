import type { SnapshotPoint } from '@tech-radar/shared';

export interface ChartPoint {
  date: string;
  starsLive: number | null;
  starsBackfill: number | null;
}

const MS_PER_DAY = 86_400_000;

function toUtcDay(date: string): number {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  return Date.UTC(year, month - 1, day);
}

function fromUtcDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * Preenche dias sem snapshot com `null` — nunca interpola sobre um gap
 * (DESIGN.md § 4) — e separa a série em LIVE/BACKFILL pra o traço
 * pontilhado do trecho reconstruído (ADR-0003). Assume o formato de dado
 * real: backfill é sempre um prefixo cronológico, live é sempre o sufixo
 * (nunca intercalados) — então há no máximo UMA transição, duplicada nas
 * duas séries no ponto de fronteira pra a linha conectar visualmente.
 */
export function toChartPoints(points: SnapshotPoint[]): ChartPoint[] {
  if (points.length === 0) return [];

  const byDay = new Map(points.map((p) => [toUtcDay(p.date), p]));
  const firstDay = toUtcDay(points[0]!.date);
  const lastDay = toUtcDay(points[points.length - 1]!.date);

  const days: Array<{ date: string; stars: number | null; source: SnapshotPoint['source'] | null }> = [];
  for (let day = firstDay; day <= lastDay; day += MS_PER_DAY) {
    const point = byDay.get(day);
    days.push(
      point
        ? { date: point.date, stars: point.stars, source: point.source }
        : { date: fromUtcDay(day), stars: null, source: null },
    );
  }

  const lastBackfillIndex = days.reduce((acc, d, i) => (d.source === 'BACKFILL' ? i : acc), -1);

  return days.map((d, i) => {
    const isBackfillSide = i <= lastBackfillIndex;
    const isBoundary = i === lastBackfillIndex;
    return {
      date: d.date,
      starsBackfill: isBackfillSide ? d.stars : null,
      starsLive: !isBackfillSide || isBoundary ? d.stars : null,
    };
  });
}

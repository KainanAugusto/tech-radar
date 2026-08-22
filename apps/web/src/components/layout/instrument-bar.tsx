import { getStats } from '@/lib/api';
import { formatRelativeTime } from '@/lib/format';

/**
 * Faixa de instrumento persistente (DESIGN.md § 5): não é decoração, é o
 * mesmo dado de `GET /api/stats`, só sempre visível — mantém o produto
 * "vivo" em vez de estático.
 */
export async function InstrumentBar() {
  const stats = await getStats();
  const now = new Date();

  const sweepLabel =
    stats.lastCollectStatus === 'FAILED'
      ? 'last sweep failed'
      : stats.lastCollectAt
        ? `last sweep ${formatRelativeTime(stats.lastCollectAt, now)}`
        : 'no sweep yet';

  return (
    <div className="border-b border-border bg-surface/60">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-1.5 font-data text-xs text-muted-foreground">
        <span>{stats.reposTracked} tracked</span>
        <span aria-hidden="true">·</span>
        <span>{stats.trackingSinceDays}d history</span>
        <span aria-hidden="true">·</span>
        <span className={stats.lastCollectStatus === 'FAILED' ? 'text-signal-danger' : undefined}>
          {sweepLabel}
        </span>
      </div>
    </div>
  );
}

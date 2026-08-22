import type { LanguageStat } from '@tech-radar/shared';
import { formatNumber, formatPercent } from '@/lib/format';
import { cn } from '@/lib/utils';

interface LanguageBarProps {
  stat: LanguageStat;
  maxTrackedCount: number;
  className?: string;
}

/**
 * A API já filtra `trackedCount >= 3` no servidor (ADR-0004) — "não
 * renderiza com <3" é guarda defensiva, não fluxo esperado. A barra
 * representa `trackedCount` (curadoria), não popularidade de ecossistema —
 * é a métrica que este produto realmente mede aqui. Sem motion (§ 9).
 */
export function LanguageBar({ stat, maxTrackedCount, className }: LanguageBarProps) {
  const trackedShare = (stat.trackedCount / maxTrackedCount) * 100;

  return (
    <div className={cn('flex items-center gap-3 border-b border-border py-2', className)}>
      <span className="w-28 shrink-0 truncate text-sm text-foreground">{stat.language}</span>
      <div className="h-1.5 flex-1 overflow-hidden rounded-sm bg-muted">
        <div className="h-full bg-signal-amber" style={{ width: `${trackedShare}%` }} />
      </div>
      <span className="w-10 shrink-0 text-right font-data text-xs text-muted-foreground">{stat.trackedCount}</span>
      <span className="w-12 shrink-0 text-right font-data text-sm tabular-nums" title="Median growth score">
        {stat.medianGrowthScore ?? '—'}
      </span>
      <span className="hidden w-16 shrink-0 text-right text-xs text-muted-foreground sm:block">
        {stat.medianStarsPct30 !== null ? formatPercent(stat.medianStarsPct30) : '—'}
      </span>
      <span className="hidden w-24 shrink-0 text-right font-data text-xs text-muted-foreground md:block">
        {formatNumber(stat.totalStars)} total
      </span>
    </div>
  );
}

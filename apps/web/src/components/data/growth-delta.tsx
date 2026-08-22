'use client';

import { CountUp } from '@/components/vendor/count-up';
import { usePrefersReducedMotion } from '@/hooks/use-reduced-motion';
import { formatPercent } from '@/lib/format';
import { windowActualDaysNote } from '@/lib/copy';
import { cn } from '@/lib/utils';

interface GrowthDeltaProps {
  deltaAbsolute: number | null;
  /** `starsPct30` — não existe versão 7d no DTO, por isso é opcional e ignorado em `windowLabel === '7d'`. */
  deltaPercent?: number | null;
  windowLabel: '7d' | '30d';
  actualDays?: number;
  className?: string;
}

/**
 * Delta absoluto é SECUNDÁRIO (DESIGN.md § 1) — count-up discreto, mais
 * contido que o preenchimento da ScoreBar. O percentual é TERCIÁRIO e
 * NUNCA anima (§ 1, § 6, ADR-0009 "guarda de hierarquia") — animá-lo
 * contradiria a própria razão de ele ser pequeno e quieto.
 */
export function GrowthDelta({
  deltaAbsolute,
  deltaPercent,
  windowLabel,
  actualDays,
  className,
}: GrowthDeltaProps) {
  const reducedMotion = usePrefersReducedMotion();

  if (deltaAbsolute === null) {
    return <span className={cn('font-data text-sm text-muted-foreground', className)}>—</span>;
  }

  const sign = deltaAbsolute > 0 ? '+' : deltaAbsolute < 0 ? '−' : '';
  const color = deltaAbsolute > 0 ? 'text-signal-amber' : 'text-muted-foreground';
  const windowDays = windowLabel === '30d' ? 30 : 7;
  const actualDaysNote = actualDays !== undefined ? windowActualDaysNote(windowDays, actualDays) : null;

  return (
    <div className={cn('flex flex-col', className)}>
      <span className={cn('font-data text-sm tabular-nums', color)}>
        {sign}
        {reducedMotion ? (
          Math.abs(deltaAbsolute)
        ) : (
          <CountUp to={Math.abs(deltaAbsolute)} duration={0.3} className="tabular-nums" />
        )}
      </span>
      {windowLabel === '30d' && deltaPercent != null && (
        <span className="text-xs text-muted-foreground">
          {formatPercent(deltaPercent)}
          {actualDaysNote ? ` ${actualDaysNote}` : ''}
        </span>
      )}
    </div>
  );
}

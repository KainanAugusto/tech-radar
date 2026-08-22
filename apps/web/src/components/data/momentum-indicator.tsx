import { formatPercent } from '@/lib/format';
import { cn } from '@/lib/utils';

interface MomentumIndicatorProps {
  momentumScore: number | null;
}

/**
 * `null` sempre que `historyQuality !== 'FULL'` — não existe "momentum
 * parcial" (REGRAS-DE-NEGOCIO.md § 5). Positivo = acelerando (âmbar,
 * mesmo vocabulário de "crescendo"); negativo = desacelerando (cyan — a
 * única leitura de "negativo" frequente e válida no domínio, DESIGN.md § 5).
 */
export function MomentumIndicator({ momentumScore }: MomentumIndicatorProps) {
  if (momentumScore === null) {
    return <span className="text-xs text-muted-foreground">Needs 30 days of history</span>;
  }

  const accelerating = momentumScore > 0;
  const decelerating = momentumScore < 0;

  return (
    <span
      className={cn(
        'font-data text-sm',
        accelerating && 'text-signal-amber',
        decelerating && 'text-signal-cyan',
        !accelerating && !decelerating && 'text-muted-foreground',
      )}
    >
      {formatPercent(momentumScore)}
      <span className="ml-1.5 text-xs text-muted-foreground">
        {accelerating ? 'accelerating' : decelerating ? 'decelerating' : 'flat'}
      </span>
    </span>
  );
}

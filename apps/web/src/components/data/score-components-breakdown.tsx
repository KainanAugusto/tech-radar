import type { ScoreComponent } from '@tech-radar/shared';

const LABELS: Record<ScoreComponent['key'], string> = {
  stars: 'Stars',
  forks: 'Forks',
  activity: 'Activity',
  contributors: 'Contributors',
};

interface ScoreComponentsBreakdownProps {
  components: ScoreComponent[];
}

/** Torna o score auditável na UI em vez de caixa preta (REGRAS-DE-NEGOCIO.md § 4). */
export function ScoreComponentsBreakdown({ components }: ScoreComponentsBreakdownProps) {
  if (components.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">No component breakdown is available in the collected evidence.</p>
    );
  }

  return (
    <div className="space-y-2">
      {components.map((c) => (
        <div key={c.key} className="flex items-center gap-3">
          <span className="w-28 shrink-0 text-xs text-muted-foreground">{LABELS[c.key]}</span>
          {c.available ? (
            <>
              <div className="h-1.5 flex-1 overflow-hidden rounded-sm bg-muted">
                <div className="h-full bg-signal-amber" style={{ width: `${c.percentile}%` }} />
              </div>
              <span className="w-20 shrink-0 text-right font-data text-xs tabular-nums text-muted-foreground">
                {Math.round(c.weight * 100)}% weight
              </span>
            </>
          ) : (
            <span className="flex-1 text-xs text-muted-foreground">not available yet</span>
          )}
        </div>
      ))}
    </div>
  );
}

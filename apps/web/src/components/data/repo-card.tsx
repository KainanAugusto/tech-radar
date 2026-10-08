import Link from 'next/link';
import type { RepositorySummary } from '@tech-radar/shared';
import { ScoreBar } from '@/components/data/score-bar';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

interface RepoCardProps {
  repo: RepositorySummary;
  className?: string;
}

/**
 * Card de Hidden Gems. `hiddenGemScore` só existe em `RepositoryDetail`
 * (não em `RepositorySummary`, que é o que `GET /api/hidden-gems` devolve)
 * — o card mostra o `growthScore` real, não inventa um número que a API não
 * dá nesta lista. Hover é borda + clareamento de superfície (DESIGN.md § 6):
 * efeito de duas propriedades CSS, "mais barato" por design — não precisa
 * de componente de vitrine (Skiper) pra isso.
 */
export function RepoCard({ repo, className }: RepoCardProps) {
  return (
    <Link
      href={`/repo/${repo.owner}/${repo.name}`}
      className={cn(
        'group block border border-border bg-surface/40 p-5 transition-colors hover:border-signal-amber hover:bg-surface',
        repo.archived && 'opacity-60',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="truncate font-data text-xs text-muted-foreground">{repo.owner}</span>
        <span className="shrink-0 font-data text-xs text-muted-foreground">{formatNumber(repo.stars)} stars</span>
      </div>
      <h3 className="mt-1 truncate text-lg text-foreground group-hover:text-signal-amber">{repo.name}</h3>
      {repo.description && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{repo.description}</p>}
      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">{repo.language ?? '—'}</span>
        <ScoreBar
          score={repo.growthScore}
          historyQuality={repo.historyQuality}
          daysTracked={repo.daysTracked}
          size="sm"
        />
      </div>
    </Link>
  );
}

import type { RepositorySummary } from '@tech-radar/shared';
import { RepoRow } from '@/components/data/repo-row';
import { getRepositoryHistory } from '@/lib/api';

interface RepoTableProps {
  repos: RepositorySummary[];
  window: 7 | 30;
  /**
   * Desligado em `/explore` de propósito (DESIGN.md § 10): cada linha visível
   * dispara um fetch de histórico à parte (sem endpoint em lote), então o
   * fan-out fica restrito às páginas com `limit` baixo — ver plano de
   * implementação, seção "Riscos".
   */
  showSparkline?: boolean;
  rankOffset?: number;
}

export async function RepoTable({ repos, window: growthWindow, showSparkline = true, rankOffset = 0 }: RepoTableProps) {
  const histories = showSparkline
    ? await Promise.all(repos.map((repo) => getRepositoryHistory(repo.owner, repo.name, 30)))
    : [];

  return (
    <ol>
      {repos.map((repo, i) => (
        <RepoRow
          key={repo.fullName}
          repo={repo}
          rank={rankOffset + i + 1}
          window={growthWindow}
          showSparkline={showSparkline}
          sparklinePoints={histories[i]?.points}
        />
      ))}
    </ol>
  );
}

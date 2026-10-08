import type { RepositorySummary } from '@tech-radar/shared';
import { RepoRow } from './repo-row';
export function SnapshotRepoTable({
  repos,
  window,
  rankOffset = 0,
}: {
  repos: RepositorySummary[];
  window: 7 | 30;
  rankOffset?: number;
}) {
  return (
    <ol>
      {repos.map((repo, i) => (
        <RepoRow key={repo.fullName} repo={repo} rank={rankOffset + i + 1} window={window} showSparkline={false} />
      ))}
    </ol>
  );
}

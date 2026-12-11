import type { Category, HistoryQuality, RepositoryDetail, RepositorySummary, ScoreComponent } from '@tech-radar/shared';

/**
 * Forma mínima que os mappers precisam do Prisma — evita acoplar todo
 * endpoint ao tipo `Repository & { metrics }` gerado inteiro.
 */
export interface RepoRowForSummary {
  owner: string;
  name: string;
  description: string | null;
  url: string;
  language: string | null;
  categories: string[];
  archived: boolean;
  metrics: {
    stars: number;
    forks: number | null;
    growthScore: number | null;
    starsDelta30: number | null;
    starsDelta7: number | null;
    starsPct30: number | null;
    daysTracked: number;
    historyQuality: string;
  } | null;
}

export interface RepoRowForDetail extends RepoRowForSummary {
  homepage: string | null;
  githubCreatedAt: Date | null;
  pushedAt: Date | null;
  firstSeenAt: Date;
  metrics:
    | (RepoRowForSummary['metrics'] & {
        contributors: number | null;
        openIssuesAndPrs: number | null;
        commits30d: number | null;
        watchers: number | null;
        forksDelta30: number | null;
        contributorsDelta30: number | null;
        momentumScore: number | null;
        hiddenGemScore: number | null;
        scoreComponents: unknown;
        computedAt: Date;
      })
    | null;
}

/**
 * Repo sem `RepositoryMetrics` (coleta ainda não rodou desde que o repo
 * entrou) é estado normal, não erro (REGRAS-DE-NEGOCIO.md §3) — tudo cai em valores
 * "vazio" honestos: stars 0, growthScore null, historyQuality BUILDING.
 */
export function toRepositorySummary(repo: RepoRowForSummary): RepositorySummary {
  const m = repo.metrics;
  return {
    owner: repo.owner,
    name: repo.name,
    fullName: `${repo.owner}/${repo.name}`,
    description: repo.description,
    url: repo.url,
    language: repo.language,
    categories: repo.categories as Category[],
    archived: repo.archived,
    stars: m?.stars ?? 0,
    forks: m?.forks ?? null,
    growthScore: m?.growthScore ?? null,
    starsDelta30: m?.starsDelta30 ?? null,
    starsDelta7: m?.starsDelta7 ?? null,
    starsPct30: m?.starsPct30 ?? null,
    daysTracked: m?.daysTracked ?? 0,
    historyQuality: (m?.historyQuality ?? 'BUILDING') as HistoryQuality,
  };
}

export function toRepositoryDetail(repo: RepoRowForDetail): RepositoryDetail {
  const summary = toRepositorySummary(repo);
  const m = repo.metrics;

  return {
    ...summary,
    homepage: repo.homepage,
    githubCreatedAt: repo.githubCreatedAt ? repo.githubCreatedAt.toISOString() : null,
    pushedAt: repo.pushedAt ? repo.pushedAt.toISOString() : null,
    firstSeenAt: repo.firstSeenAt.toISOString(),

    contributors: m?.contributors ?? null,
    openIssuesAndPrs: m?.openIssuesAndPrs ?? null,
    commits30d: m?.commits30d ?? null,
    watchers: m?.watchers ?? null,

    forksDelta30: m?.forksDelta30 ?? null,
    contributorsDelta30: m?.contributorsDelta30 ?? null,

    momentumScore: m?.momentumScore ?? null,
    hiddenGemScore: m?.hiddenGemScore ?? null,

    scoreComponents: normalizeScoreComponents(m?.scoreComponents),
    computedAt: m?.computedAt ? m.computedAt.toISOString() : null,
  };
}

/** O motor persiste um envelope; aceita também arrays de registros antigos. */
export function normalizeScoreComponents(value: unknown): ScoreComponent[] {
  const candidate = Array.isArray(value)
    ? value
    : value && typeof value === 'object' && 'components' in value
      ? value.components
      : null;
  if (!Array.isArray(candidate)) return [];
  const keys = new Set(['stars', 'forks', 'activity', 'contributors']);
  const seen = new Set<string>();
  const result: ScoreComponent[] = [];
  for (const component of candidate) {
    if (!component || typeof component !== 'object') continue;
    const { key, percentile, weight, available } = component as Record<string, unknown>;
    if (typeof key !== 'string' || !keys.has(key) || seen.has(key)) continue;
    if (typeof weight !== 'number' || !Number.isFinite(weight) || weight < 0 || weight > 1) continue;
    if (typeof available !== 'boolean') continue;
    if (
      percentile !== null &&
      (typeof percentile !== 'number' || !Number.isFinite(percentile) || percentile < 0 || percentile > 100)
    )
      continue;
    if (available && percentile === null) continue;
    seen.add(key);
    result.push({ key: key as ScoreComponent['key'], percentile, weight, available });
  }
  return result;
}

import { dampedRate } from './damping';
import { classifyHistoryQuality, computeDaysTracked, resolveWindow } from './window';
import type { ResolvedWindow } from './window';
import { computeGrowthScoreForRepo } from './growth-score';
import type { GrowthScoreResult } from './growth-score';
import { computeMomentumScores } from './momentum-score';
import { computeHiddenGemScores } from './hidden-gem-score';
import { K_CONTRIBUTORS, K_FORKS, K_STARS, PARTIAL_MIN_DAYS } from './constants';
import type { HistoryQuality, RepoInput, RepoMetricsResult, ScoreComponentsBreakdown, SnapshotInput } from './scoring.types';

interface PerRepoWindows {
  repositoryId: string;
  latest: SnapshotInput | null;
  daysTracked: number;
  historyQuality: HistoryQuality;
  archived: boolean;
  active: boolean;
  pushedAt: Date | null;

  starsWindow30: ResolvedWindow | null;
  starsWindow7: ResolvedWindow | null;
  forksWindow30: ResolvedWindow | null;
  contributorsWindow30: ResolvedWindow | null;

  /** Janela escolhida para o Growth Score: maior disponível entre 30d e 7d (REGRAS-DE-NEGOCIO § 4). */
  growthWindow: 7 | 30 | null;
  growthActualDays: number | null;
  starsRateForGrowth: number | null;
  forksRateForGrowth: number | null;
  contributorsRateForGrowth: number | null;
}

function computePerRepoWindows(repo: RepoInput): PerRepoWindows {
  const sorted = [...repo.snapshots].sort((a, b) => a.date.getTime() - b.date.getTime());
  const latest = sorted.length > 0 ? sorted[sorted.length - 1]! : null;

  const daysTracked = computeDaysTracked(sorted);
  const historyQuality = classifyHistoryQuality(daysTracked);

  const starsWindow30 = resolveWindow(sorted, 30, 'stars');
  const starsWindow7 = resolveWindow(sorted, 7, 'stars');
  const forksWindow30 = resolveWindow(sorted, 30, 'forks');
  const forksWindow7 = resolveWindow(sorted, 7, 'forks');
  const contributorsWindow30 = resolveWindow(sorted, 30, 'contributors');
  const contributorsWindow7 = resolveWindow(sorted, 7, 'contributors');

  let growthWindow: 7 | 30 | null = null;
  let growthActualDays: number | null = null;
  let starsRateForGrowth: number | null = null;
  let forksRateForGrowth: number | null = null;
  let contributorsRateForGrowth: number | null = null;

  // Mesma janela para TODOS os componentes do repo — se o growth caiu para
  // 7d, forks/contributors também usam 7d (não faz sentido misturar).
  if (daysTracked >= PARTIAL_MIN_DAYS) {
    if (starsWindow30) {
      growthWindow = 30;
      growthActualDays = starsWindow30.actualDays;
      starsRateForGrowth = dampedRate(starsWindow30.beforeValue, starsWindow30.afterValue, K_STARS);
      if (forksWindow30) forksRateForGrowth = dampedRate(forksWindow30.beforeValue, forksWindow30.afterValue, K_FORKS);
      if (contributorsWindow30) {
        contributorsRateForGrowth = dampedRate(contributorsWindow30.beforeValue, contributorsWindow30.afterValue, K_CONTRIBUTORS);
      }
    } else if (starsWindow7) {
      growthWindow = 7;
      growthActualDays = starsWindow7.actualDays;
      starsRateForGrowth = dampedRate(starsWindow7.beforeValue, starsWindow7.afterValue, K_STARS);
      if (forksWindow7) forksRateForGrowth = dampedRate(forksWindow7.beforeValue, forksWindow7.afterValue, K_FORKS);
      if (contributorsWindow7) {
        contributorsRateForGrowth = dampedRate(contributorsWindow7.beforeValue, contributorsWindow7.afterValue, K_CONTRIBUTORS);
      }
    }
  }

  return {
    repositoryId: repo.repositoryId,
    latest,
    daysTracked,
    historyQuality,
    archived: repo.archived,
    active: repo.active,
    pushedAt: repo.pushedAt,
    starsWindow30,
    starsWindow7,
    forksWindow30,
    contributorsWindow30,
    growthWindow,
    growthActualDays,
    starsRateForGrowth,
    forksRateForGrowth,
    contributorsRateForGrowth,
  };
}

/**
 * Motor de score completo: repos + snapshots → métricas. Função pura, sem
 * I/O, sem `new Date()` interno — "agora" é sempre o parâmetro `now`
 * (ARQUITETURA.md: motor de score é função pura, testável isoladamente).
 *
 * Batch sobre o conjunto INTEIRO de propósito: percentil exige comparar
 * contra todo mundo, então não existe "recalcular um repo isolado"
 * (REGRAS-DE-NEGOCIO.md §8).
 */
export function computeAllMetrics(repos: RepoInput[], now: Date): RepoMetricsResult[] {
  const perRepo = repos.map(computePerRepoWindows);

  // Pools de percentil do Growth Score — só entre repos não-BUILDING, só
  // com o componente disponível (REGRAS-DE-NEGOCIO § 2 e § 4).
  const nonBuilding = perRepo.filter((r) => r.historyQuality !== 'BUILDING');
  const starsPool = nonBuilding.filter((r) => r.starsRateForGrowth !== null).map((r) => r.starsRateForGrowth as number);
  const forksPool = nonBuilding.filter((r) => r.forksRateForGrowth !== null).map((r) => r.forksRateForGrowth as number);
  const contributorsPool = nonBuilding
    .filter((r) => r.contributorsRateForGrowth !== null)
    .map((r) => r.contributorsRateForGrowth as number);
  const activityPool = nonBuilding
    .filter((r) => r.latest?.commits30d !== null && r.latest?.commits30d !== undefined)
    .map((r) => r.latest!.commits30d as number);

  const BUILDING_GROWTH_RESULT: GrowthScoreResult = { growthScore: null, components: [] };

  const growthResults = new Map<string, GrowthScoreResult>(
    perRepo.map((r): readonly [string, GrowthScoreResult] => {
      if (r.historyQuality === 'BUILDING') {
        return [r.repositoryId, BUILDING_GROWTH_RESULT];
      }
      const result = computeGrowthScoreForRepo([
        { key: 'stars', value: r.starsRateForGrowth, pool: starsPool },
        { key: 'forks', value: r.forksRateForGrowth, pool: forksPool },
        { key: 'activity', value: r.latest?.commits30d ?? null, pool: activityPool },
        { key: 'contributors', value: r.contributorsRateForGrowth, pool: contributorsPool },
      ]);
      return [r.repositoryId, result];
    }),
  );

  // Momentum precisa das taxas de 7d E 30d SEPARADAMENTE — independente de
  // qual janela o growth score escolheu para este repo.
  const momentumResults = computeMomentumScores(
    perRepo.map((r) => ({
      repositoryId: r.repositoryId,
      isFullHistory: r.historyQuality === 'FULL',
      starsRate7: r.starsWindow7 ? dampedRate(r.starsWindow7.beforeValue, r.starsWindow7.afterValue, K_STARS) : null,
      starsRate30: r.starsWindow30 ? dampedRate(r.starsWindow30.beforeValue, r.starsWindow30.afterValue, K_STARS) : null,
    })),
  );

  const hiddenGemResults = computeHiddenGemScores(
    perRepo.map((r) => ({
      repositoryId: r.repositoryId,
      stars: r.latest?.stars ?? 0,
      archived: r.archived,
      active: r.active,
      pushedAt: r.pushedAt,
      daysTracked: r.daysTracked,
      growthScore: growthResults.get(r.repositoryId)?.growthScore ?? null,
    })),
    now,
  );

  return perRepo.map((r): RepoMetricsResult => {
    const growth = growthResults.get(r.repositoryId)!;

    const scoreComponents: ScoreComponentsBreakdown | null =
      r.historyQuality === 'BUILDING'
        ? null
        : { window: r.growthWindow, actualDays: r.growthActualDays, components: growth.components };

    const starsPct30 =
      r.starsWindow30 && r.starsWindow30.beforeValue > 0
        ? ((r.starsWindow30.afterValue - r.starsWindow30.beforeValue) / r.starsWindow30.beforeValue) * 100
        : null;

    return {
      repositoryId: r.repositoryId,
      computedAt: now,

      stars: r.latest?.stars ?? 0,
      forks: r.latest?.forks ?? null,
      contributors: r.latest?.contributors ?? null,
      openIssuesAndPrs: r.latest?.openIssuesAndPrs ?? null,
      commits30d: r.latest?.commits30d ?? null,
      watchers: r.latest?.watchers ?? null,

      starsDelta7: r.starsWindow7 ? r.starsWindow7.afterValue - r.starsWindow7.beforeValue : null,
      starsDelta30: r.starsWindow30 ? r.starsWindow30.afterValue - r.starsWindow30.beforeValue : null,
      starsPct30,
      forksDelta30: r.forksWindow30 ? r.forksWindow30.afterValue - r.forksWindow30.beforeValue : null,
      contributorsDelta30: r.contributorsWindow30
        ? r.contributorsWindow30.afterValue - r.contributorsWindow30.beforeValue
        : null,

      starsRate7: r.starsWindow7 ? dampedRate(r.starsWindow7.beforeValue, r.starsWindow7.afterValue, K_STARS) : null,
      starsRate30: r.starsWindow30 ? dampedRate(r.starsWindow30.beforeValue, r.starsWindow30.afterValue, K_STARS) : null,
      forksRate30: r.forksWindow30 ? dampedRate(r.forksWindow30.beforeValue, r.forksWindow30.afterValue, K_FORKS) : null,
      contributorsRate30: r.contributorsWindow30
        ? dampedRate(r.contributorsWindow30.beforeValue, r.contributorsWindow30.afterValue, K_CONTRIBUTORS)
        : null,

      growthScore: growth.growthScore,
      momentumScore: momentumResults.get(r.repositoryId) ?? null,
      hiddenGemScore: hiddenGemResults.get(r.repositoryId) ?? null,

      daysTracked: r.daysTracked,
      historyQuality: r.historyQuality,
      scoreComponents,
    };
  });
}

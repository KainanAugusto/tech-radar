export type HistoryQuality = 'BUILDING' | 'PARTIAL' | 'FULL';

export type MetricKey = 'stars' | 'forks' | 'contributors';

export interface SnapshotInput {
  date: Date;
  stars: number;
  forks: number | null;
  contributors: number | null;
  commits30d: number | null;
  openIssuesAndPrs: number | null;
  watchers: number | null;
}

export interface RepoInput {
  repositoryId: string;
  archived: boolean;
  active: boolean;
  pushedAt: Date | null;
  /** Não precisa vir ordenado — o motor ordena defensivamente. */
  snapshots: SnapshotInput[];
}

export interface ScoreComponent {
  key: 'stars' | 'forks' | 'activity' | 'contributors';
  /** Arredondado — é para exibição/breakdown, não para o cálculo interno. */
  percentile: number | null;
  /** Peso efetivo após renormalização. Soma dos disponíveis = 1. */
  weight: number;
  available: boolean;
}

export interface ScoreComponentsBreakdown {
  window: 7 | 30 | null;
  actualDays: number | null;
  components: ScoreComponent[];
}

export interface RepoMetricsResult {
  repositoryId: string;
  computedAt: Date;

  // valores correntes — copiados do snapshot mais recente
  stars: number;
  forks: number | null;
  contributors: number | null;
  openIssuesAndPrs: number | null;
  commits30d: number | null;
  watchers: number | null;

  // deltas absolutos — valor SECUNDÁRIO da UI (DESIGN.md § 1)
  starsDelta7: number | null;
  starsDelta30: number | null;
  starsPct30: number | null;
  forksDelta30: number | null;
  contributorsDelta30: number | null;

  // taxas amortecidas — para o breakdown do score, não arredondadas
  starsRate7: number | null;
  starsRate30: number | null;
  forksRate30: number | null;
  contributorsRate30: number | null;

  growthScore: number | null;
  momentumScore: number | null;
  hiddenGemScore: number | null;

  daysTracked: number;
  historyQuality: HistoryQuality;
  scoreComponents: ScoreComponentsBreakdown | null;
}

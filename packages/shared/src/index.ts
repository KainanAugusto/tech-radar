/**
 * Contrato de dados entre a API e o web.
 *
 * Existe para que o frontend nao redeclare os tipos de resposta e saia de
 * sincronia com a API. Aqui vao SO tipos e constantes de dominio — nenhuma
 * logica, nenhuma dependencia de runtime.
 *
 * O contrato em prosa (rotas, query params, codigos) esta em docs/API.md.
 */

// ─────────────────────────────────────────────────────────────────────
// Dominio
// ─────────────────────────────────────────────────────────────────────

export const CATEGORIES = [
  'WEB',
  'FRONTEND',
  'BACKEND',
  'FULLSTACK',
  'DATABASE',
  'DEVOPS',
  'AI_ML',
  'MOBILE',
  'DESKTOP',
  'CLI',
] as const;

export type Category = (typeof CATEGORIES)[number];

/** Rotulos de exibicao. A UI e em ingles (ver docs/DESIGN.md). */
export const CATEGORY_LABELS: Record<Category, string> = {
  WEB: 'Web',
  FRONTEND: 'Frontend',
  BACKEND: 'Backend',
  FULLSTACK: 'Fullstack',
  DATABASE: 'Database',
  DEVOPS: 'DevOps',
  AI_ML: 'AI/ML',
  MOBILE: 'Mobile',
  DESKTOP: 'Desktop',
  CLI: 'CLI',
};

export type RepoSource = 'SEED' | 'DISCOVERED';
export type SnapshotSource = 'LIVE' | 'BACKFILL';

/**
 * Quanto historico existe. A UI DEVE ramificar nisto — no lancamento a
 * maioria dos repos estara em BUILDING ou PARTIAL, e isso e o estado
 * normal, nao um caso de erro.
 */
export type HistoryQuality = 'BUILDING' | 'PARTIAL' | 'FULL';

export type GrowthWindow = 7 | 30;
export type HistoryWindow = 30 | 90 | 365;

// ─────────────────────────────────────────────────────────────────────
// Respostas
// ─────────────────────────────────────────────────────────────────────

export interface RepositorySummary {
  owner: string;
  name: string;
  /** `owner/name`. Chave estavel para a UI; nao usar em coleta. */
  fullName: string;
  description: string | null;
  url: string;
  language: string | null;
  categories: Category[];
  archived: boolean;

  stars: number;
  forks: number | null;

  /**
   * Valor PRIMARIO da UI. 0..100, ranking percentil dentro do conjunto
   * monitorado. `null` enquanto historyQuality === 'BUILDING'.
   */
  growthScore: number | null;

  /** Valor SECUNDARIO: delta absoluto. Concreto e legivel ("+912"). */
  starsDelta30: number | null;

  /** Mesma ideia, janela de 7d — usado no toggle 7d/30d de /trending. */
  starsDelta7: number | null;

  /**
   * Valor TERCIARIO. Crescimento real de projeto estabelecido fica em
   * 1-5%/mes — nao construa hierarquia visual em cima disto.
   * Ver docs/DESIGN.md.
   */
  starsPct30: number | null;

  daysTracked: number;
  historyQuality: HistoryQuality;
}

/** Qual componente entrou no score e com que peso apos renormalizacao. */
export interface ScoreComponent {
  key: 'stars' | 'forks' | 'activity' | 'contributors';
  /** Percentil bruto 0..100 do componente. */
  percentile: number | null;
  /** Peso efetivo apos renormalizar sobre os disponiveis. Soma = 1. */
  weight: number;
  available: boolean;
}

export interface RepositoryDetail extends RepositorySummary {
  homepage: string | null;
  githubCreatedAt: string | null;
  pushedAt: string | null;
  firstSeenAt: string;

  contributors: number | null;
  /** Inclui pull requests. Rotular como "open issues + PRs" (ADR-0002). */
  openIssuesAndPrs: number | null;
  commits30d: number | null;
  watchers: number | null;

  forksDelta30: number | null;
  contributorsDelta30: number | null;

  /** Aceleracao, nao crescimento. `null` se historyQuality !== 'FULL'. */
  momentumScore: number | null;
  hiddenGemScore: number | null;

  /** Torna o score auditavel na UI em vez de caixa preta. */
  scoreComponents: ScoreComponent[];

  computedAt: string | null;
}

export interface SnapshotPoint {
  /** `YYYY-MM-DD`, UTC. */
  date: string;
  stars: number;
  forks: number | null;
  contributors: number | null;
  openIssuesAndPrs: number | null;
  /**
   * BACKFILL = reconstruido de timestamps de stargazers, so `stars`.
   * O grafico deve distinguir visualmente este trecho da serie.
   */
  source: SnapshotSource;
}

export interface RepositoryHistory {
  fullName: string;
  window: HistoryWindow;
  points: SnapshotPoint[];
  /** true se algum ponto veio de BACKFILL. Dispara a nota de rodape na UI. */
  hasBackfill: boolean;
}

export interface LanguageStat {
  language: string;
  /**
   * Numero de repos monitorados com esta linguagem primaria.
   * ATENCAO: mede a curadoria, nao o ecossistema. A UI DEVE rotular
   * como "in our tracked set (n=X)". Ver ADR-0004.
   */
  trackedCount: number;
  /** Mediana — nao media: um outlier nao sequestra a barra. */
  medianStarsPct30: number | null;
  medianGrowthScore: number | null;
  totalStars: number;
}

export interface Stats {
  reposTracked: number;
  snapshotsTotal: number;
  /** ISO. Alimenta o "last updated" do dashboard. */
  lastCollectAt: string | null;
  lastCollectStatus: 'SUCCESS' | 'PARTIAL' | 'FAILED' | 'RUNNING' | null;
  /** Dias desde a primeira coleta. O selo "tracking since". */
  trackingSinceDays: number;
  /** Dias UTC distintos com snapshots, sem presumir coleta contínua. */
  collectionDays: number;
  /** Intervalo inclusivo entre o primeiro e o último snapshot. */
  historySpanDays: number;
  latestSnapshotAt: string | null;
  languagesTracked: number;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  perPage: number;
  total: number;
  totalPages: number;
}

export const SORT_OPTIONS = ['growth', 'momentum', 'stars', 'starsDelta', 'name'] as const;

export type SortOption = (typeof SORT_OPTIONS)[number];

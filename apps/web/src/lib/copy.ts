import type { HistoryQuality } from '@tech-radar/shared';

/**
 * Strings que não podem mentir (DESIGN.md § 4, § 2, § 3) e as regras dos ADRs
 * de rótulo (0002, 0004, 0007) — centralizadas aqui para corrigir num só
 * lugar. `daysTracked` no gate BUILDING vem de REGRAS-DE-NEGOCIO.md § 3
 * (`daysTracked < 7`), autoritativo sobre o exemplo ilustrativo de
 * DESIGN.md § 2 (que cita "12/30 days" — inconsistente com o próprio § 3
 * do mesmo doc; ver plano de implementação).
 */

export function historyBadgeLabel(quality: HistoryQuality, daysTracked: number): string {
  switch (quality) {
    case 'BUILDING':
      return `history building · ${daysTracked}/7 days`;
    case 'PARTIAL':
      return '7d score · building toward 30d';
    case 'FULL':
      return '30d score + momentum';
  }
}

/** Usado dentro da `ScoreBar` quando `score === null`. Mesmo texto do badge BUILDING. */
export function scoreBuildingLabel(daysTracked: number): string {
  return `history building · ${daysTracked}/7 days`;
}

/**
 * Versão compacta pra `ScoreBar size="sm"` (linha de tabela densa) — a
 * frase completa estoura uma coluna de poucos rem quando a maioria dos
 * repos está em BUILDING, que é o estado normal de lançamento (DESIGN.md
 * § 3). Mesmo dado, só sem a prosa.
 */
export function scoreBuildingLabelCompact(daysTracked: number): string {
  return `${daysTracked}/7d`;
}

/** `scoreComponents` com algum `available: false` — nunca apresentar score parcial como completo. */
export function partialScoreNote(availableKeys: string[]): string {
  return `Based on ${availableKeys.join(' + ')} only`;
}

/** ADR-0007: o score é relativo ao conjunto monitorado, nunca um valor absoluto. */
export function growthScoreRelativeLabel(percentile: number): string {
  return `Grows faster than ${percentile}% of tracked projects`;
}

/** ADR-0004: `trackedCount` mede curadoria, não o ecossistema — nunca "most popular". */
export function languageTrackedSetLabel(n: number): string {
  return `Languages in our tracked set (n=${n})`;
}

/** ADR-0002: `openIssuesAndPrs` inclui PRs — o rótulo precisa dizer isso. */
export const OPEN_ISSUES_LABEL = 'Open issues + PRs';

/** GitHub só resolve ~500 contributors e conta por e-mail — nunca apresentar como exato. */
export function approximateContributorsLabel(n: number): string {
  return `~${formatCompact(n)} contributors`;
}
export const CONTRIBUTORS_TOOLTIP =
  'GitHub resolves at most ~500 contributors per repo, counted by commit email — treat this as an approximation, not an exact count.';

function formatCompact(n: number): string {
  return n < 1000 ? String(n) : `${(n / 1000).toFixed(1)}k`;
}

/** Janela real difere da nominal quando há gap no cron (REGRAS-DE-NEGOCIO.md § 3). */
export function windowActualDaysNote(windowDays: number, actualDays: number): string | null {
  if (actualDays === windowDays) return null;
  return `over ${actualDays} days`;
}

export const RADAR_CALIBRATING_LEGEND =
  'Calibrating — no signal yet. Check back once the radar has tracked a few days of history.';

export const EMPTY_STATE_COPY = {
  'trending-empty': {
    title: 'No eligible trends in the available history',
    body: 'Trending excludes archived repositories and requires at least 7 days of tracked history. Missing history does not mean zero growth.',
  },
  'gems-empty': {
    title: 'No hidden gems in the available history',
    body: 'Eligibility requires 200–8,000 stars, activity within 30 days of the observation, at least 14 days of tracked history, and a computed growth score. No repository in the available dataset meets all these rules.',
  },
  'search-no-results': {
    title: 'No repositories match these filters',
    body: 'Try widening the language, category, or minimum star count.',
  },
} as const;

export type EmptyStateVariant = keyof typeof EMPTY_STATE_COPY;

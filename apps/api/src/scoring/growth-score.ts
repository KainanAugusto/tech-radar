import { GROWTH_WEIGHTS } from './constants';
import { percentileRank } from './percentile';
import type { ScoreComponent } from './scoring.types';

export interface GrowthComponentInput {
  key: ScoreComponent['key'];
  /** Valor bruto deste repo — taxa amortecida (stars/forks/contributors) ou nível (activity). `null` = indisponível. */
  value: number | null;
  /** Pool de todo o conjunto elegível — inclui o próprio `value` quando disponível (contrato de percentileRank). */
  pool: number[];
}

interface EvaluatedComponent {
  key: ScoreComponent['key'];
  weight: number;
  available: boolean;
  /** Percentil bruto (não arredondado) — só usado internamente na média ponderada. */
  percentile: number | null;
}

export interface GrowthScoreResult {
  growthScore: number | null;
  components: ScoreComponent[];
}

function round4(n: number): number {
  return Math.round(n * 10_000) / 10_000;
}

/**
 * O núcleo aritmético do Growth Score, separado do cálculo de percentil de
 * propósito — é isto que reproduz exatamente os 3 casos numéricos da doc
 * (tudo disponível → 56, stars+forks → 53, só stars → 50), sem precisar
 * construir um pool artificial que produza 50/62/80/30 por acaso.
 *
 * `weightTotal === 0` (nada disponível) → null, nunca zero
 * (REGRAS-DE-NEGOCIO § 4 e § 9).
 */
export function combineWeightedPercentiles(entries: EvaluatedComponent[]): GrowthScoreResult {
  const weightTotal = entries.filter((e) => e.available).reduce((sum, e) => sum + e.weight, 0);

  if (weightTotal === 0) {
    return {
      growthScore: null,
      components: entries.map((e) => ({ key: e.key, percentile: null, weight: 0, available: false })),
    };
  }

  const components: ScoreComponent[] = entries.map((e) => ({
    key: e.key,
    percentile: e.available ? Math.round(e.percentile as number) : null,
    weight: e.available ? round4(e.weight / weightTotal) : 0,
    available: e.available,
  }));

  const weightedSum = entries.filter((e) => e.available).reduce((sum, e) => sum + e.weight * (e.percentile as number), 0);

  return { growthScore: Math.round(weightedSum / weightTotal), components };
}

/**
 * Growth Score de UM repo a partir de valores brutos + pools do conjunto
 * inteiro. Wrapper fino sobre `combineWeightedPercentiles` — calcula o
 * percentil de cada componente a partir do pool antes de combinar.
 */
export function computeGrowthScoreForRepo(inputs: GrowthComponentInput[]): GrowthScoreResult {
  const evaluated: EvaluatedComponent[] = inputs.map((input) => {
    const available = input.value !== null && input.pool.length > 0;
    return {
      key: input.key,
      weight: GROWTH_WEIGHTS[input.key],
      available,
      percentile: available ? percentileRank(input.value as number, input.pool) : null,
    };
  });

  return combineWeightedPercentiles(evaluated);
}

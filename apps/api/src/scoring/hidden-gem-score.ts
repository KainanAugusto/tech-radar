import {
  HIDDEN_GEM_GROWTH_WEIGHT,
  HIDDEN_GEM_MAX_PUSHED_DAYS_AGO,
  HIDDEN_GEM_MAX_STARS,
  HIDDEN_GEM_MIN_DAYS_TRACKED,
  HIDDEN_GEM_MIN_STARS,
  HIDDEN_GEM_RARITY_WEIGHT,
  MS_PER_DAY,
} from './constants';
import { percentileRank } from './percentile';

export interface HiddenGemInput {
  repositoryId: string;
  stars: number;
  archived: boolean;
  active: boolean;
  pushedAt: Date | null;
  daysTracked: number;
  growthScore: number | null;
}

/** Exportado para reuso na query de listagem (mesma regra, um lugar só). */
export function isHiddenGemEligible(input: HiddenGemInput, now: Date): boolean {
  if (input.stars < HIDDEN_GEM_MIN_STARS || input.stars > HIDDEN_GEM_MAX_STARS) return false;
  if (input.archived || !input.active) return false;
  if (input.daysTracked < HIDDEN_GEM_MIN_DAYS_TRACKED) return false;
  if (input.growthScore === null) return false;
  if (!input.pushedAt) return false;

  const daysSincePush = (now.getTime() - input.pushedAt.getTime()) / MS_PER_DAY;
  return daysSincePush <= HIDDEN_GEM_MAX_PUSHED_DAYS_AGO;
}

/**
 * O núcleo aritmético, separado do cálculo de percentil de propósito —
 * reproduz exatamente o exemplo da doc (stars=4200, growthScore=87,
 * percentil=35 → 78) sem precisar construir um pool artificial de 21
 * elementos só para acertar um percentil específico.
 */
export function combineHiddenGemScore(growthScore: number, starsPercentileAmongEligible: number): number {
  return Math.round(HIDDEN_GEM_GROWTH_WEIGHT * growthScore + HIDDEN_GEM_RARITY_WEIGHT * (100 - starsPercentileAmongEligible));
}

/**
 * `0,6 × growthScore + 0,4 × (100 − percentil de stars ENTRE OS ELEGÍVEIS)`.
 * O percentil de stars é calculado só dentro do conjunto elegível —
 * comparar com o Kubernetes tornaria o termo constante e inútil
 * (REGRAS-DE-NEGOCIO § 6).
 */
export function computeHiddenGemScores(inputs: HiddenGemInput[], now: Date): Map<string, number | null> {
  const eligible = inputs.filter((r) => isHiddenGemEligible(r, now));
  const starsPool = eligible.map((r) => r.stars);

  const result = new Map<string, number | null>();
  for (const input of inputs) {
    if (!isHiddenGemEligible(input, now)) {
      result.set(input.repositoryId, null);
      continue;
    }

    const starsPct = percentileRank(input.stars, starsPool);
    result.set(input.repositoryId, combineHiddenGemScore(input.growthScore as number, starsPct));
  }

  return result;
}

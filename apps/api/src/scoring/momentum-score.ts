import { percentileRank } from './percentile';

export interface MomentumInput {
  repositoryId: string;
  /** Requer historyQuality === 'FULL' (daysTracked >= 30) — sem momentum parcial (REGRAS-DE-NEGOCIO § 5). */
  isFullHistory: boolean;
  starsRate7: number | null;
  starsRate30: number | null;
}

/**
 * Momentum = aceleração, não crescimento: responde "está ganhando força
 * agora?", não "cresceu?". `ritmo7 = taxa(7d) × 30/7`, comparado a
 * `taxa(30d)`. Positivo = acelerando.
 *
 * Batch: o percentil da diferença é ranqueado só entre repos com FULL
 * history — comparar aceleração de um repo com 10 dias de histórico não
 * faz sentido (REGRAS-DE-NEGOCIO § 5).
 */
export function computeMomentumScores(inputs: MomentumInput[]): Map<string, number | null> {
  const eligible = inputs.filter((r) => r.isFullHistory && r.starsRate7 !== null && r.starsRate30 !== null);

  const diffs = eligible.map((r) => (r.starsRate7 as number) * (30 / 7) - (r.starsRate30 as number));

  const result = new Map<string, number | null>();
  for (const input of inputs) {
    if (!input.isFullHistory || input.starsRate7 === null || input.starsRate30 === null) {
      result.set(input.repositoryId, null);
      continue;
    }
    const diff = input.starsRate7 * (30 / 7) - input.starsRate30;
    result.set(input.repositoryId, Math.round(percentileRank(diff, diffs)));
  }

  return result;
}

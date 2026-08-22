import { combineWeightedPercentiles, computeGrowthScoreForRepo } from './growth-score';
import { GROWTH_WEIGHTS } from './constants';

describe('combineWeightedPercentiles — os 3 casos numéricos de REGRAS-DE-NEGOCIO § 4', () => {
  it('tudo disponível (pct: stars 50, forks 62, ativ. 80, contrib. 30) → 56', () => {
    const result = combineWeightedPercentiles([
      { key: 'stars', weight: GROWTH_WEIGHTS.stars, available: true, percentile: 50 },
      { key: 'forks', weight: GROWTH_WEIGHTS.forks, available: true, percentile: 62 },
      { key: 'activity', weight: GROWTH_WEIGHTS.activity, available: true, percentile: 80 },
      { key: 'contributors', weight: GROWTH_WEIGHTS.contributors, available: true, percentile: 30 },
    ]);

    expect(result.growthScore).toBe(56);
    // pesos não renormalizados (tudo disponível) — somam 1
    expect(result.components.find((c) => c.key === 'stars')?.weight).toBeCloseTo(0.5, 4);
  });

  it('só stars + forks (renormalizado: 0,714 / 0,286) → 53', () => {
    const result = combineWeightedPercentiles([
      { key: 'stars', weight: GROWTH_WEIGHTS.stars, available: true, percentile: 50 },
      { key: 'forks', weight: GROWTH_WEIGHTS.forks, available: true, percentile: 62 },
      { key: 'activity', weight: GROWTH_WEIGHTS.activity, available: false, percentile: null },
      { key: 'contributors', weight: GROWTH_WEIGHTS.contributors, available: false, percentile: null },
    ]);

    expect(result.growthScore).toBe(53);
    expect(result.components.find((c) => c.key === 'stars')?.weight).toBeCloseTo(0.7143, 3);
    expect(result.components.find((c) => c.key === 'forks')?.weight).toBeCloseTo(0.2857, 3);
  });

  it('só stars (lançamento — histórico só de backfill) → 50', () => {
    const result = combineWeightedPercentiles([
      { key: 'stars', weight: GROWTH_WEIGHTS.stars, available: true, percentile: 50 },
      { key: 'forks', weight: GROWTH_WEIGHTS.forks, available: false, percentile: null },
      { key: 'activity', weight: GROWTH_WEIGHTS.activity, available: false, percentile: null },
      { key: 'contributors', weight: GROWTH_WEIGHTS.contributors, available: false, percentile: null },
    ]);

    expect(result.growthScore).toBe(50);
    expect(result.components.find((c) => c.key === 'stars')?.weight).toBe(1);
  });

  it('nenhum componente disponível → null, nunca zero', () => {
    const result = combineWeightedPercentiles([
      { key: 'stars', weight: GROWTH_WEIGHTS.stars, available: false, percentile: null },
      { key: 'forks', weight: GROWTH_WEIGHTS.forks, available: false, percentile: null },
      { key: 'activity', weight: GROWTH_WEIGHTS.activity, available: false, percentile: null },
      { key: 'contributors', weight: GROWTH_WEIGHTS.contributors, available: false, percentile: null },
    ]);

    expect(result.growthScore).toBeNull();
    expect(result.components.every((c) => !c.available && c.weight === 0)).toBe(true);
  });

  it('componente indisponível nunca aparece com peso > 0', () => {
    const result = combineWeightedPercentiles([
      { key: 'stars', weight: GROWTH_WEIGHTS.stars, available: true, percentile: 50 },
      { key: 'forks', weight: GROWTH_WEIGHTS.forks, available: false, percentile: null },
      { key: 'activity', weight: GROWTH_WEIGHTS.activity, available: false, percentile: null },
      { key: 'contributors', weight: GROWTH_WEIGHTS.contributors, available: false, percentile: null },
    ]);

    const forks = result.components.find((c) => c.key === 'forks');
    expect(forks?.weight).toBe(0);
    expect(forks?.percentile).toBeNull();
  });
});

describe('computeGrowthScoreForRepo — integração com pool/percentil real', () => {
  it('repo no meio do pool (percentil 50) com todos os componentes iguais produz score ~50', () => {
    // pool de 3: valores baixo/médio/alto para cada componente; nosso repo é o "médio" em todos
    const result = computeGrowthScoreForRepo([
      { key: 'stars', value: 0.05, pool: [0.01, 0.05, 0.09] },
      { key: 'forks', value: 0.05, pool: [0.01, 0.05, 0.09] },
      { key: 'activity', value: 50, pool: [10, 50, 90] },
      { key: 'contributors', value: 0.05, pool: [0.01, 0.05, 0.09] },
    ]);

    expect(result.growthScore).toBe(50);
  });

  it('componente com pool vazio conta como indisponível', () => {
    const result = computeGrowthScoreForRepo([
      { key: 'stars', value: 0.05, pool: [0.01, 0.05, 0.09] },
      { key: 'forks', value: null, pool: [] },
      { key: 'activity', value: null, pool: [] },
      { key: 'contributors', value: null, pool: [] },
    ]);

    expect(result.growthScore).toBe(50); // só stars disponível, percentil 50 -> score 50
    expect(result.components.find((c) => c.key === 'forks')?.available).toBe(false);
  });
});

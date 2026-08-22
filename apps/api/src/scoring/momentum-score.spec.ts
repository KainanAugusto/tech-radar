import { computeMomentumScores } from './momentum-score';
import { dampedRate } from './damping';
import { K_STARS } from './constants';

describe('computeMomentumScores', () => {
  it('gate: sem FULL history retorna null mesmo com as duas taxas presentes', () => {
    const result = computeMomentumScores([
      { repositoryId: 'r1', isFullHistory: false, starsRate7: 0.05, starsRate30: 0.03 },
    ]);
    expect(result.get('r1')).toBeNull();
  });

  it('gate: falta rate7 retorna null', () => {
    const result = computeMomentumScores([
      { repositoryId: 'r1', isFullHistory: true, starsRate7: null, starsRate30: 0.03 },
    ]);
    expect(result.get('r1')).toBeNull();
  });

  it('gate: falta rate30 retorna null', () => {
    const result = computeMomentumScores([
      { repositoryId: 'r1', isFullHistory: true, starsRate7: 0.05, starsRate30: null },
    ]);
    expect(result.get('r1')).toBeNull();
  });

  it('reproduz o exemplo numérico da doc: 30k→30.3k (7d) e 30k→30.9k (30d) → acelerando (diff > 0)', () => {
    const rate7 = dampedRate(30_000, 30_300, K_STARS);
    const rate30 = dampedRate(30_000, 30_900, K_STARS);
    const diff = rate7 * (30 / 7) - rate30;

    expect(diff).toBeCloseTo(0.01265, 4); // verificado: docs/REGRAS-DE-NEGOCIO.md § 5

    // sozinho no pool -> percentil 50 (nada para comparar), mas não deve ser null
    const result = computeMomentumScores([{ repositoryId: 'r1', isFullHistory: true, starsRate7: rate7, starsRate30: rate30 }]);
    expect(result.get('r1')).toBe(50);
  });

  it('repo acelerando fica acima do repo desacelerando no ranking', () => {
    const result = computeMomentumScores([
      // acelera: ritmo de 7d bem maior que o de 30d
      { repositoryId: 'accelerating', isFullHistory: true, starsRate7: 0.10, starsRate30: 0.02 },
      // desacelera: ritmo de 7d bem menor que o de 30d
      { repositoryId: 'decelerating', isFullHistory: true, starsRate7: 0.01, starsRate30: 0.05 },
    ]);

    expect(result.get('accelerating')!).toBeGreaterThan(result.get('decelerating')!);
  });

  it('repo sem FULL history não entra no pool de comparação dos demais', () => {
    const result = computeMomentumScores([
      { repositoryId: 'full-1', isFullHistory: true, starsRate7: 0.05, starsRate30: 0.03 },
      { repositoryId: 'full-2', isFullHistory: true, starsRate7: 0.03, starsRate30: 0.05 },
      { repositoryId: 'partial', isFullHistory: false, starsRate7: 0.99, starsRate30: 0.01 }, // seria o "mais acelerado" se contasse
    ]);

    expect(result.get('partial')).toBeNull();
    // com só 2 elegíveis, um fica em 0 e outro em 100
    const values = [result.get('full-1'), result.get('full-2')].sort((a, b) => (a ?? 0) - (b ?? 0));
    expect(values).toEqual([0, 100]);
  });
});

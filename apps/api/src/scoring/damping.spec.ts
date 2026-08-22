import { dampedRate } from './damping';
import { K_STARS } from './constants';

describe('dampedRate — os 5 casos de referência de REGRAS-DE-NEGOCIO § 1', () => {
  it('100 → 500 stars: 0,6667 (não +400% do percentual puro)', () => {
    expect(dampedRate(100, 500, K_STARS)).toBeCloseTo(0.6667, 4);
  });

  it('10.000 → 12.000 stars: 0,1905 (não +20%)', () => {
    expect(dampedRate(10_000, 12_000, K_STARS)).toBeCloseTo(0.1905, 4);
  });

  it('5.000 → 5.400 stars: 0,0727 (não +8%)', () => {
    expect(dampedRate(5_000, 5_400, K_STARS)).toBeCloseTo(0.0727, 4);
  });

  it('30.000 → 30.900 stars (mês real de projeto grande): 0,0295 (não +3%)', () => {
    expect(dampedRate(30_000, 30_900, K_STARS)).toBeCloseTo(0.0295, 4);
  });

  it('100 → 105 stars: 0,0083 (não +5%)', () => {
    expect(dampedRate(100, 105, K_STARS)).toBeCloseTo(0.0083, 4);
  });

  it('o pequeno ainda ganha do grande, mas por ~3,5x — não por 20x como no percentual puro', () => {
    const small = dampedRate(100, 500, K_STARS); // era +400%
    const big = dampedRate(10_000, 12_000, K_STARS); // era +20%
    expect(small / big).toBeCloseTo(3.5, 1);
  });

  it('crescimento zero produz taxa zero', () => {
    expect(dampedRate(1000, 1000, K_STARS)).toBe(0);
  });

  it('queda produz taxa negativa', () => {
    expect(dampedRate(1000, 900, K_STARS)).toBeLessThan(0);
  });
});

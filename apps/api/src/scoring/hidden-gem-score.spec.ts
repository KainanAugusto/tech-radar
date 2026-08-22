import { combineHiddenGemScore, computeHiddenGemScores, isHiddenGemEligible } from './hidden-gem-score';
import type { HiddenGemInput } from './hidden-gem-score';

const NOW = new Date('2026-08-17T00:00:00Z');
const DAY = 24 * 60 * 60 * 1000;

function makeInput(overrides: Partial<HiddenGemInput> = {}): HiddenGemInput {
  return {
    repositoryId: 'r1',
    stars: 4200,
    archived: false,
    active: true,
    pushedAt: new Date(NOW.getTime() - 5 * DAY),
    daysTracked: 20,
    growthScore: 87,
    ...overrides,
  };
}

describe('combineHiddenGemScore — o exemplo numérico de REGRAS-DE-NEGOCIO § 6', () => {
  it('stars=4200, growthScore=87, percentil=35 → 78', () => {
    expect(combineHiddenGemScore(87, 35)).toBe(78);
  });
});

describe('isHiddenGemEligible', () => {
  it('aceita um candidato típico', () => {
    expect(isHiddenGemEligible(makeInput(), NOW)).toBe(true);
  });

  it('rejeita menos de 200 stars', () => {
    expect(isHiddenGemEligible(makeInput({ stars: 199 }), NOW)).toBe(false);
  });

  it('rejeita mais de 8000 stars', () => {
    expect(isHiddenGemEligible(makeInput({ stars: 8001 }), NOW)).toBe(false);
  });

  it('aceita exatamente nos limites (200 e 8000)', () => {
    expect(isHiddenGemEligible(makeInput({ stars: 200 }), NOW)).toBe(true);
    expect(isHiddenGemEligible(makeInput({ stars: 8000 }), NOW)).toBe(true);
  });

  it('rejeita repo arquivado', () => {
    expect(isHiddenGemEligible(makeInput({ archived: true }), NOW)).toBe(false);
  });

  it('rejeita repo inativo', () => {
    expect(isHiddenGemEligible(makeInput({ active: false }), NOW)).toBe(false);
  });

  it('rejeita daysTracked < 14', () => {
    expect(isHiddenGemEligible(makeInput({ daysTracked: 13 }), NOW)).toBe(false);
  });

  it('aceita exatamente daysTracked = 14', () => {
    expect(isHiddenGemEligible(makeInput({ daysTracked: 14 }), NOW)).toBe(true);
  });

  it('rejeita growthScore null', () => {
    expect(isHiddenGemEligible(makeInput({ growthScore: null }), NOW)).toBe(false);
  });

  it('rejeita pushedAt null (nunca visto empurrar código)', () => {
    expect(isHiddenGemEligible(makeInput({ pushedAt: null }), NOW)).toBe(false);
  });

  it('rejeita pushedAt há mais de 30 dias — projeto parado não é gem', () => {
    expect(isHiddenGemEligible(makeInput({ pushedAt: new Date(NOW.getTime() - 31 * DAY) }), NOW)).toBe(false);
  });

  it('aceita pushedAt exatamente há 30 dias', () => {
    expect(isHiddenGemEligible(makeInput({ pushedAt: new Date(NOW.getTime() - 30 * DAY) }), NOW)).toBe(true);
  });
});

describe('computeHiddenGemScores', () => {
  it('repo não elegível recebe null, não zero', () => {
    const result = computeHiddenGemScores([makeInput({ stars: 50_000 })], NOW);
    expect(result.get('r1')).toBeNull();
  });

  it('percentil de stars é calculado só entre os elegíveis, não o conjunto inteiro', () => {
    const result = computeHiddenGemScores(
      [
        makeInput({ repositoryId: 'gem-pequena', stars: 300, growthScore: 80 }),
        makeInput({ repositoryId: 'gem-grande', stars: 7000, growthScore: 80 }),
        makeInput({ repositoryId: 'nao-elegivel', stars: 50_000, growthScore: 95 }), // fora da faixa
      ],
      NOW,
    );

    // "gem-pequena" tem MENOS stars entre os elegíveis -> bônus de raridade maior -> score maior
    expect(result.get('gem-pequena')!).toBeGreaterThan(result.get('gem-grande')!);
    expect(result.get('nao-elegivel')).toBeNull();
  });

  it('repo isolado (único elegível) recebe percentil 50 de stars, não null nem erro', () => {
    const result = computeHiddenGemScores([makeInput({ growthScore: 90 })], NOW);
    expect(result.get('r1')).toBe(combineHiddenGemScore(90, 50));
  });
});

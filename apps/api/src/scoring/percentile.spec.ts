import { percentileRank } from './percentile';

describe('percentileRank', () => {
  it('reproduz o exemplo de 5 repos de REGRAS-DE-NEGOCIO § 2', () => {
    // D=0,0083 C=0,0295 E=0,0727 B=0,1905 A=0,6667 -> percentis 0,25,50,75,100
    const dataset = [0.0083, 0.0295, 0.0727, 0.1905, 0.6667];

    expect(percentileRank(0.0083, dataset)).toBeCloseTo(0, 5);
    expect(percentileRank(0.0295, dataset)).toBeCloseTo(25, 5);
    expect(percentileRank(0.0727, dataset)).toBeCloseTo(50, 5);
    expect(percentileRank(0.1905, dataset)).toBeCloseTo(75, 5);
    expect(percentileRank(0.6667, dataset)).toBeCloseTo(100, 5);
  });

  it('dataset com 1 elemento retorna 50 (nada para comparar)', () => {
    expect(percentileRank(42, [42])).toBe(50);
  });

  it('dataset vazio retorna 50', () => {
    expect(percentileRank(42, [])).toBe(50);
  });

  it('empates recebem o mesmo percentil', () => {
    const dataset = [1, 2, 2, 2, 5];
    const pctOfTiedValue = percentileRank(2, dataset);
    // as 3 ocorrências de "2" devem ter o mesmo percentil entre si
    expect(percentileRank(2, dataset)).toBe(pctOfTiedValue);
    // e esse percentil conta só os estritamente menores (1 valor < 2, de 4 comparações possíveis)
    expect(pctOfTiedValue).toBeCloseTo((1 / 4) * 100, 5);
  });

  it('o menor membro do dataset fica em 0', () => {
    expect(percentileRank(1, [1, 2, 3])).toBe(0);
  });

  it('o maior membro do dataset fica em 100', () => {
    expect(percentileRank(3, [1, 2, 3])).toBe(100);
  });
});

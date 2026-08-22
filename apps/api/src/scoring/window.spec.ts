import { classifyHistoryQuality, computeDaysTracked, resolveWindow } from './window';
import type { SnapshotInput } from './scoring.types';

const DAY = 24 * 60 * 60 * 1000;
const BASE = new Date('2026-08-17T00:00:00Z').getTime();

function snap(daysAgo: number, overrides: Partial<SnapshotInput> = {}): SnapshotInput {
  return {
    date: new Date(BASE - daysAgo * DAY),
    stars: 1000,
    forks: 100,
    contributors: 20,
    commits30d: 50,
    openIssuesAndPrs: 10,
    watchers: 5,
    ...overrides,
  };
}

describe('resolveWindow', () => {
  it('resolve quando existe um snapshot exatamente na janela', () => {
    const snapshots = [snap(30, { stars: 900 }), snap(0, { stars: 1000 })];
    const result = resolveWindow(snapshots, 30, 'stars');
    expect(result).toEqual({ beforeValue: 900, afterValue: 1000, actualDays: 30 });
  });

  it('tolera gap dentro de 1.5x a janela (cron falhou alguns dias)', () => {
    const snapshots = [snap(40, { stars: 900 }), snap(0, { stars: 1000 })];
    const result = resolveWindow(snapshots, 30, 'stars'); // 40 <= 30*1.5=45
    expect(result).not.toBeNull();
    expect(result?.actualDays).toBe(40);
  });

  it('recusa gap maior que 1.5x a janela — não finge que é a janela pedida', () => {
    const snapshots = [snap(50, { stars: 900 }), snap(0, { stars: 1000 })]; // 50 > 45
    expect(resolveWindow(snapshots, 30, 'stars')).toBeNull();
  });

  it('limite exato de tolerância (windowDays × 1.5) ainda resolve', () => {
    const snapshots = [snap(45, { stars: 900 }), snap(0, { stars: 1000 })];
    expect(resolveWindow(snapshots, 30, 'stars')).not.toBeNull();
  });

  it('repo novo demais para a janela retorna null', () => {
    const snapshots = [snap(5, { stars: 950 }), snap(0, { stars: 1000 })];
    expect(resolveWindow(snapshots, 30, 'stars')).toBeNull();
  });

  it('ignora snapshot de backfill sem a métrica pedida (forks null)', () => {
    const snapshots = [
      snap(60, { stars: 800, forks: null }), // backfill: só stars
      snap(30, { stars: 900, forks: 90 }), // primeiro LIVE
      snap(0, { stars: 1000, forks: 100 }),
    ];
    const result = resolveWindow(snapshots, 30, 'forks');
    // "after" com forks não-null = dia 0; "before" com forks não-null e <= dia 30 = dia 30
    expect(result).toEqual({ beforeValue: 90, afterValue: 100, actualDays: 30 });
  });

  it('funciona com entrada fora de ordem (ordena defensivamente)', () => {
    const snapshots = [snap(0, { stars: 1000 }), snap(30, { stars: 900 })];
    expect(resolveWindow(snapshots, 30, 'stars')).toEqual({ beforeValue: 900, afterValue: 1000, actualDays: 30 });
  });

  it('array vazio retorna null', () => {
    expect(resolveWindow([], 30, 'stars')).toBeNull();
  });

  it('um único snapshot retorna null (sem "antes" para comparar)', () => {
    expect(resolveWindow([snap(0)], 30, 'stars')).toBeNull();
  });
});

describe('computeDaysTracked', () => {
  it('um único snapshot conta como 1 dia', () => {
    expect(computeDaysTracked([snap(0)])).toBe(1);
  });

  it('span entre mais antigo e mais recente, +1', () => {
    expect(computeDaysTracked([snap(0), snap(29)])).toBe(30);
  });

  it('conta o backfill — span inclui pontos antes de firstSeenAt', () => {
    expect(computeDaysTracked([snap(0), snap(89)])).toBe(90);
  });

  it('funciona fora de ordem', () => {
    expect(computeDaysTracked([snap(29), snap(0), snap(15)])).toBe(30);
  });

  it('array vazio retorna 0', () => {
    expect(computeDaysTracked([])).toBe(0);
  });
});

describe('classifyHistoryQuality', () => {
  it.each([
    [0, 'BUILDING'],
    [6, 'BUILDING'],
    [7, 'PARTIAL'],
    [29, 'PARTIAL'],
    [30, 'FULL'],
    [365, 'FULL'],
  ])('daysTracked=%i -> %s', (days, expected) => {
    expect(classifyHistoryQuality(days)).toBe(expected);
  });
});

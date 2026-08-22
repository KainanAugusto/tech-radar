import { computeAllMetrics } from './scoring.engine';
import type { RepoInput, SnapshotInput } from './scoring.types';

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date('2026-08-17T00:00:00Z');

function daysAgo(n: number): Date {
  return new Date(NOW.getTime() - n * DAY);
}

function snap(daysAgoN: number, overrides: Partial<SnapshotInput> = {}): SnapshotInput {
  return {
    date: daysAgo(daysAgoN),
    stars: 1000,
    forks: 100,
    contributors: 20,
    commits30d: 50,
    openIssuesAndPrs: 10,
    watchers: 5,
    ...overrides,
  };
}

function repo(id: string, snapshots: SnapshotInput[], overrides: Partial<RepoInput> = {}): RepoInput {
  return {
    repositoryId: id,
    archived: false,
    active: true,
    pushedAt: daysAgo(1),
    snapshots,
    ...overrides,
  };
}

describe('computeAllMetrics — histórico insuficiente (BUILDING)', () => {
  it('repo com 1 único snapshot: tudo null, sem scoreComponents', () => {
    const [result] = computeAllMetrics([repo('r1', [snap(0)])], NOW);

    expect(result!.historyQuality).toBe('BUILDING');
    expect(result!.growthScore).toBeNull();
    expect(result!.momentumScore).toBeNull();
    expect(result!.hiddenGemScore).toBeNull();
    expect(result!.scoreComponents).toBeNull();
    expect(result!.daysTracked).toBe(1);
  });

  it('3 dias de histórico ainda é BUILDING (< 7)', () => {
    const [result] = computeAllMetrics([repo('r1', [snap(3, { stars: 900 }), snap(0, { stars: 1000 })])], NOW);
    expect(result!.historyQuality).toBe('BUILDING');
    expect(result!.growthScore).toBeNull();
  });
});

describe('computeAllMetrics — histórico parcial (PARTIAL)', () => {
  it('10 dias de histórico: growth via janela de 7d, momentum permanece null', () => {
    const snapshots = [snap(10, { stars: 900 }), snap(0, { stars: 1000 })];
    const [result] = computeAllMetrics([repo('r1', snapshots)], NOW);

    expect(result!.historyQuality).toBe('PARTIAL');
    expect(result!.growthScore).not.toBeNull();
    expect(result!.scoreComponents?.window).toBe(7);
    expect(result!.momentumScore).toBeNull(); // exige FULL (REGRAS-DE-NEGOCIO § 5)
  });
});

describe('computeAllMetrics — histórico completo (FULL)', () => {
  it('35 dias de histórico com pontos em 0/7/30: growth via 30d, momentum calculado', () => {
    const snapshots = [
      snap(35, { stars: 8000, forks: 500, contributors: 40 }),
      snap(7, { stars: 9500, forks: 550, contributors: 42 }),
      snap(0, { stars: 10_000, forks: 600, contributors: 45 }),
    ];
    const [result] = computeAllMetrics([repo('r1', snapshots)], NOW);

    expect(result!.historyQuality).toBe('FULL');
    expect(result!.growthScore).not.toBeNull();
    expect(result!.scoreComponents?.window).toBe(30);
    expect(result!.momentumScore).not.toBeNull();
    expect(result!.starsDelta30).toBe(2000);
    expect(result!.starsPct30).toBeCloseTo(25, 1); // (10000-8000)/8000*100
  });

  it('repo só com backfill de stars (forks/contributors/commits null): growth usa só stars, peso 1', () => {
    const snapshots = [
      snap(35, { stars: 8000, forks: null, contributors: null, commits30d: null }),
      snap(0, { stars: 10_000, forks: null, contributors: null, commits30d: null }),
    ];
    const [result] = computeAllMetrics([repo('r1', snapshots)], NOW);

    expect(result!.growthScore).not.toBeNull();
    expect(result!.forksRate30).toBeNull();
    expect(result!.contributorsRate30).toBeNull();

    const starsComponent = result!.scoreComponents?.components.find((c) => c.key === 'stars');
    expect(starsComponent?.available).toBe(true);
    expect(starsComponent?.weight).toBe(1);

    const forksComponent = result!.scoreComponents?.components.find((c) => c.key === 'forks');
    expect(forksComponent?.available).toBe(false);
    expect(forksComponent?.weight).toBe(0);
  });
});

describe('computeAllMetrics — ranking relativo entre repos', () => {
  it('repo que cresce mais rápido tem growthScore maior', () => {
    const fastGrowing = repo('fast', [snap(30, { stars: 1000 }), snap(0, { stars: 3000 })]);
    const slowGrowing = repo('slow', [snap(30, { stars: 10_000 }), snap(0, { stars: 10_100 })]);

    const results = computeAllMetrics([fastGrowing, slowGrowing], NOW);
    const fast = results.find((r) => r.repositoryId === 'fast')!;
    const slow = results.find((r) => r.repositoryId === 'slow')!;

    expect(fast.growthScore!).toBeGreaterThan(slow.growthScore!);
  });

  it('BUILDING não entra no pool de percentil dos demais repos', () => {
    // varia TODOS os componentes na mesma direção — senão forks/activity/contributors
    // empatados diluiriam a diferença (só stars, 50% do peso, teria efeito)
    const established1 = repo('e1', [
      snap(30, { stars: 1000, forks: 100, contributors: 20, commits30d: 10 }),
      snap(0, { stars: 1100, forks: 105, contributors: 21, commits30d: 15 }),
    ]);
    const established2 = repo('e2', [
      snap(30, { stars: 1000, forks: 100, contributors: 20, commits30d: 10 }),
      snap(0, { stars: 1200, forks: 130, contributors: 25, commits30d: 40 }),
    ]);
    const tooNew = repo('new', [snap(2, { stars: 500 }), snap(0, { stars: 3000 })]); // taxa gigante, mas BUILDING

    const results = computeAllMetrics([established1, established2, tooNew], NOW);

    expect(results.find((r) => r.repositoryId === 'new')!.growthScore).toBeNull();
    // os dois estabelecidos continuam ranqueados só entre si (0 e 100), não distorcidos pelo novo
    const e1 = results.find((r) => r.repositoryId === 'e1')!.growthScore!;
    const e2 = results.find((r) => r.repositoryId === 'e2')!.growthScore!;
    expect([e1, e2].sort((a, b) => a - b)).toEqual([0, 100]);
  });
});

describe('computeAllMetrics — Hidden Gem de ponta a ponta', () => {
  it('repo pequeno, ativo, crescendo: elegível e com score', () => {
    const gem = repo(
      'gem',
      [snap(20, { stars: 3000 }), snap(0, { stars: 4200 })],
      { pushedAt: daysAgo(2) },
    );
    const [result] = computeAllMetrics([gem], NOW);

    expect(result!.hiddenGemScore).not.toBeNull();
  });

  it('repo grande demais (>8000 stars): não elegível, null', () => {
    const big = repo('big', [snap(20, { stars: 50_000 }), snap(0, { stars: 55_000 })], { pushedAt: daysAgo(2) });
    const [result] = computeAllMetrics([big], NOW);

    expect(result!.hiddenGemScore).toBeNull();
  });

  it('repo arquivado: nunca é gem mesmo com stars/atividade elegíveis', () => {
    const archived = repo('archived', [snap(20, { stars: 3000 }), snap(0, { stars: 4200 })], {
      archived: true,
      pushedAt: daysAgo(2),
    });
    const [result] = computeAllMetrics([archived], NOW);

    expect(result!.hiddenGemScore).toBeNull();
  });

  it('repo sem push recente (>30 dias): não é gem — projeto parado', () => {
    const stale = repo('stale', [snap(60, { stars: 3000 }), snap(0, { stars: 4200 })], { pushedAt: daysAgo(45) });
    const [result] = computeAllMetrics([stale], NOW);

    expect(result!.hiddenGemScore).toBeNull();
  });
});

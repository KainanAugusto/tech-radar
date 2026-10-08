import { toRepositoryDetail, toRepositorySummary } from './repository.mapper';
import type { RepoRowForDetail, RepoRowForSummary } from './repository.mapper';

function baseRow(): RepoRowForSummary {
  return {
    owner: 'honojs',
    name: 'hono',
    description: 'Web framework',
    url: 'https://github.com/honojs/hono',
    language: 'TypeScript',
    categories: ['BACKEND', 'WEB'],
    archived: false,
    metrics: {
      stars: 31_714,
      forks: 1225,
      growthScore: 62,
      starsDelta30: 912,
      starsDelta7: 210,
      starsPct30: 2.96,
      daysTracked: 45,
      historyQuality: 'FULL',
    },
  };
}

describe('toRepositorySummary', () => {
  it('monta fullName a partir de owner/name', () => {
    expect(toRepositorySummary(baseRow()).fullName).toBe('honojs/hono');
  });

  it('repassa os valores de metrics quando presentes', () => {
    const result = toRepositorySummary(baseRow());
    expect(result.growthScore).toBe(62);
    expect(result.starsDelta30).toBe(912);
    expect(result.historyQuality).toBe('FULL');
  });

  it('repo sem RepositoryMetrics (coleta ainda não rodou) vira estado BUILDING honesto, não erro', () => {
    const row = { ...baseRow(), metrics: null };
    const result = toRepositorySummary(row);

    expect(result.stars).toBe(0);
    expect(result.growthScore).toBeNull();
    expect(result.historyQuality).toBe('BUILDING');
    expect(result.daysTracked).toBe(0);
  });
});

describe('toRepositoryDetail', () => {
  function detailRow(): RepoRowForDetail {
    return {
      ...baseRow(),
      homepage: 'https://hono.dev',
      githubCreatedAt: new Date('2021-12-13T00:00:00Z'),
      pushedAt: new Date('2026-08-17T00:00:00Z'),
      firstSeenAt: new Date('2026-07-01T00:00:00Z'),
      metrics: {
        ...baseRow().metrics!,
        contributors: 345,
        openIssuesAndPrs: 365,
        commits30d: 184,
        watchers: 234,
        forksDelta30: 25,
        contributorsDelta30: 3,
        momentumScore: 70,
        hiddenGemScore: null,
        scoreComponents: [{ key: 'stars', percentile: 50, weight: 1, available: true }],
        computedAt: new Date('2026-08-18T03:00:00Z'),
      },
    };
  }

  it('inclui os campos extras de detalhe e serializa datas como ISO string', () => {
    const result = toRepositoryDetail(detailRow());

    expect(result.contributors).toBe(345);
    expect(result.openIssuesAndPrs).toBe(365);
    expect(result.momentumScore).toBe(70);
    expect(result.pushedAt).toBe('2026-08-17T00:00:00.000Z');
    expect(result.scoreComponents).toHaveLength(1);
  });

  it('sem metrics: scoreComponents vira array vazio, não null/undefined', () => {
    const row = { ...detailRow(), metrics: null };
    expect(toRepositoryDetail(row).scoreComponents).toEqual([]);
  });

  it('normaliza o envelope realmente persistido sem alterar percentis ou pesos', () => {
    const row = detailRow();
    const components = [
      { key: 'stars', percentile: 62.5, weight: 1, available: true },
      { key: 'forks', percentile: null, weight: 0, available: false },
    ];
    row.metrics!.scoreComponents = { window: 7, actualDays: 8, components };
    expect(toRepositoryDetail(row).scoreComponents).toEqual(components);
    expect(row.metrics!.scoreComponents).toEqual({ window: 7, actualDays: 8, components });
  });

  it('não fabrica componentes para JSON inválido ou valores fora da escala', () => {
    const row = detailRow();
    for (const value of [
      { components: {} },
      [{ key: 'stars', percentile: 101, weight: 1, available: true }],
      [{ key: 'stars', percentile: null, weight: 1, available: true }],
    ]) {
      row.metrics!.scoreComponents = value;
      expect(toRepositoryDetail(row).scoreComponents).toEqual([]);
    }
  });
});

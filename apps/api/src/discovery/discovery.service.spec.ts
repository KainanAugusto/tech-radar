import { DiscoveryService } from './discovery.service';
import type { GithubSearchItem } from '../github/github.types';

function makeItem(overrides: Partial<GithubSearchItem> = {}): GithubSearchItem {
  return {
    githubId: 1,
    owner: 'someone',
    name: 'cool-project',
    description: 'A cool growing project',
    url: 'https://github.com/someone/cool-project',
    language: 'Rust',
    stars: 500,
    isFork: false,
    archived: false,
    pushedAt: '2026-08-01T00:00:00Z',
    ...overrides,
  };
}

function makePrismaMock() {
  return {
    repository: {
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({}),
    },
  };
}

function makeGithubMock() {
  return {
    searchRepositories: jest.fn(),
  };
}

describe('DiscoveryService.buildQuery', () => {

  const service = new DiscoveryService({} as any, {} as any, {} as any);

  it('inclui faixa de stars, created e pushed, is:public e archived:false', () => {
    const query = service.buildQuery(new Date('2026-08-17T00:00:00Z'));
    expect(query).toMatch(/stars:\d+\.\.\d+/);
    expect(query).toMatch(/created:>\d{4}-\d{2}-\d{2}/);
    expect(query).toMatch(/pushed:>\d{4}-\d{2}-\d{2}/);
    expect(query).toContain('is:public');
    expect(query).toContain('archived:false');
  });

  it('a mesma semana ISO produz a mesma faixa de stars (determinístico) — as datas embutidas ainda variam dia a dia, pois são relativas a `at`', () => {
    const a = service.buildQuery(new Date('2026-08-17T03:00:00Z')); // segunda, semana 34
    const b = service.buildQuery(new Date('2026-08-19T20:00:00Z')); // quarta, mesma semana 34

    const starsRange = (q: string) => q.match(/stars:\d+\.\.\d+/)?.[0];
    expect(starsRange(a)).toBe(starsRange(b));
  });

  it('semanas diferentes tendem a produzir queries diferentes (rotação)', () => {
    const week1 = service.buildQuery(new Date('2026-08-17T00:00:00Z'));
    const week2 = service.buildQuery(new Date('2026-08-24T00:00:00Z'));
    expect(week1).not.toBe(week2);
  });
});

describe('DiscoveryService.isNoise', () => {

  const service = new DiscoveryService({} as any, {} as any, {} as any);

  it('aceita um candidato normal', () => {
    expect(service.isNoise(makeItem())).toBe(false);
  });

  it('rejeita fork', () => {
    expect(service.isNoise(makeItem({ isFork: true }))).toBe(true);
  });

  it('rejeita sem linguagem detectada', () => {
    expect(service.isNoise(makeItem({ language: null }))).toBe(true);
  });

  it('rejeita sem descrição', () => {
    expect(service.isNoise(makeItem({ description: null }))).toBe(true);
  });

  it.each(['awesome-rust', 'list-of-things', 'my-cool-list', 'repo-index', 'the-book', 'api-docs'])(
    'rejeita nome que casa o padrão de ruído: %s',
    (name) => {
      expect(service.isNoise(makeItem({ name }))).toBe(true);
    },
  );

  it('não rejeita nome que só contém substring parecida mas não casa a palavra inteira', () => {
    // "docker" não deveria cair no padrão de \bdocs?\b
    expect(service.isNoise(makeItem({ name: 'docker-compose-helper' }))).toBe(false);
  });
});

describe('DiscoveryService.discoverWeekly', () => {
  let prisma: ReturnType<typeof makePrismaMock>;
  let github: ReturnType<typeof makeGithubMock>;
  let service: DiscoveryService;

  beforeEach(() => {
    prisma = makePrismaMock();
    github = makeGithubMock();

    service = new DiscoveryService(prisma as any, github as any, { acquire: jest.fn().mockResolvedValue('owner'), release: jest.fn() } as any);
  });

  it('insere candidatos novos e válidos', async () => {
    github.searchRepositories.mockResolvedValueOnce({ items: [makeItem()], totalCount: 1 }).mockResolvedValueOnce({
      items: [],
      totalCount: 1,
    });

    const summary = await service.discoverWeekly({ at: new Date('2026-08-17T00:00:00Z') });

    expect(summary.candidatesInserted).toBe(1);
    expect(prisma.repository.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ source: 'DISCOVERED', categories: [] }) }),
    );
  });

  it('filtra ruído antes de consultar o banco', async () => {
    github.searchRepositories
      .mockResolvedValueOnce({ items: [makeItem({ name: 'awesome-list' })], totalCount: 1 })
      .mockResolvedValueOnce({ items: [], totalCount: 1 });

    const summary = await service.discoverWeekly({ at: new Date('2026-08-17T00:00:00Z') });

    expect(summary.candidatesFiltered).toBe(1);
    expect(summary.candidatesInserted).toBe(0);
    expect(prisma.repository.findUnique).not.toHaveBeenCalled();
  });

  it('não insere candidato já conhecido (githubId existente)', async () => {
    prisma.repository.findUnique.mockResolvedValue({ id: 'existing' });
    github.searchRepositories
      .mockResolvedValueOnce({ items: [makeItem()], totalCount: 1 })
      .mockResolvedValueOnce({ items: [], totalCount: 1 });

    const summary = await service.discoverWeekly({ at: new Date('2026-08-17T00:00:00Z') });

    expect(summary.candidatesAlreadyKnown).toBe(1);
    expect(prisma.repository.create).not.toHaveBeenCalled();
  });

  it('dry-run não escreve no banco', async () => {
    github.searchRepositories
      .mockResolvedValueOnce({ items: [makeItem()], totalCount: 1 })
      .mockResolvedValueOnce({ items: [], totalCount: 1 });

    const summary = await service.discoverWeekly({ at: new Date('2026-08-17T00:00:00Z'), dryRun: true });

    expect(summary.candidatesInserted).toBe(1); // contabiliza, mas não persiste
    expect(prisma.repository.create).not.toHaveBeenCalled();
  });
});

import { CollectorService } from './collector.service';
import { GithubGoneError, GithubNotFoundError, GithubRateLimitError } from '../github/github.errors';
import type { GithubRepoData } from '../github/github.types';

function makeRepoData(overrides: Partial<GithubRepoData> = {}): GithubRepoData {
  return {
    githubId: 1,
    owner: 'someone',
    name: 'project',
    description: 'desc',
    url: 'https://github.com/someone/project',
    homepage: null,
    language: 'TypeScript',
    stars: 1000,
    forks: 100,
    openIssuesAndPrs: 20,
    watchers: 50,
    archived: false,
    pushedAt: '2026-08-01T00:00:00Z',
    githubCreatedAt: '2020-01-01T00:00:00Z',
    ...overrides,
  };
}

function makePrismaMock() {
  return {
    repository: {
      findMany: jest.fn(),
      update: jest.fn().mockResolvedValue({}),
    },
    snapshot: {
      upsert: jest.fn().mockResolvedValue({}),
    },
    collectorRun: {
      create: jest.fn().mockResolvedValue({ id: 'run-1' }),
      update: jest.fn().mockResolvedValue({}),
    },
    $transaction: jest.fn((ops: unknown[]) => Promise.all(ops)),
  };
}

function makeGithubMock() {
  return {
    getRepositoryById: jest.fn(),
    getContributorsCount: jest.fn().mockResolvedValue(42),
    getCommits30dCount: jest.fn().mockResolvedValue(10),
    getRequestCount: jest.fn().mockReturnValue(0),
  };
}

function makeScoringMock() {
  return {
    recomputeAll: jest.fn().mockResolvedValue({ reposScored: 0 }),
  };
}

describe('CollectorService.collectDaily', () => {
  let prisma: ReturnType<typeof makePrismaMock>;
  let github: ReturnType<typeof makeGithubMock>;
  let scoring: ReturnType<typeof makeScoringMock>;
  let service: CollectorService;

  beforeEach(() => {
    prisma = makePrismaMock();
    github = makeGithubMock();
    scoring = makeScoringMock();

    service = new CollectorService(prisma as any, github as any, scoring as any, { acquire: jest.fn().mockResolvedValue('owner'), release: jest.fn() } as any);
  });

  it('processa cada repo ativo e escreve snapshot', async () => {
    prisma.repository.findMany.mockResolvedValue([{ id: 'r1', githubId: 111, owner: 'a', name: 'b' }]);
    github.getRepositoryById.mockResolvedValue(makeRepoData({ githubId: 111, owner: 'a', name: 'b' }));

    const summary = await service.collectDaily();

    expect(summary).toEqual({
      reposProcessed: 1,
      reposOk: 1,
      reposFailed: 0,
      snapshotsWritten: 1,
      requestsUsed: 3,
    });
    expect(prisma.snapshot.upsert).toHaveBeenCalledTimes(1);
    expect(prisma.collectorRun.create).toHaveBeenCalledWith({ data: { kind: 'DAILY_SNAPSHOT', status: 'RUNNING' } });
    expect(prisma.collectorRun.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'run-1' }, data: expect.objectContaining({ status: 'SUCCESS' }) }),
    );
  });

  it('recalcula o score do conjunto inteiro ao final de uma coleta real', async () => {
    prisma.repository.findMany.mockResolvedValue([{ id: 'r1', githubId: 111, owner: 'a', name: 'b' }]);
    github.getRepositoryById.mockResolvedValue(makeRepoData({ githubId: 111, owner: 'a', name: 'b' }));

    await service.collectDaily();

    expect(scoring.recomputeAll).toHaveBeenCalledTimes(1);
  });

  it('dry-run NÃO recalcula score — não escreve nada, então não há o que recalcular', async () => {
    prisma.repository.findMany.mockResolvedValue([{ id: 'r1', githubId: 111, owner: 'a', name: 'b' }]);
    github.getRepositoryById.mockResolvedValue(makeRepoData());

    await service.collectDaily({ dryRun: true });

    expect(scoring.recomputeAll).not.toHaveBeenCalled();
  });

  it('recalcula score mesmo com falhas parciais — histórico parcial é normal, não motivo pra pular', async () => {
    prisma.repository.findMany.mockResolvedValue([
      { id: 'r1', githubId: 1, owner: 'a', name: 'one' },
      { id: 'r2', githubId: 2, owner: 'b', name: 'two' },
    ]);
    github.getRepositoryById.mockImplementation((id: number) =>
      id === 1 ? Promise.reject(new GithubNotFoundError('1')) : Promise.resolve(makeRepoData({ githubId: 2 })),
    );

    await service.collectDaily();

    expect(scoring.recomputeAll).toHaveBeenCalledTimes(1);
  });

  it('dry-run consulta a API mas não escreve nada no banco', async () => {
    prisma.repository.findMany.mockResolvedValue([{ id: 'r1', githubId: 111, owner: 'a', name: 'b' }]);
    github.getRepositoryById.mockResolvedValue(makeRepoData());

    const summary = await service.collectDaily({ dryRun: true });

    expect(summary.requestsUsed).toBe(3);
    expect(summary.reposOk).toBe(1);
    expect(prisma.snapshot.upsert).not.toHaveBeenCalled();
    expect(prisma.repository.update).not.toHaveBeenCalled();
    expect(prisma.collectorRun.create).not.toHaveBeenCalled();
    expect(prisma.collectorRun.update).not.toHaveBeenCalled();
  });

  it('marca active=false quando o repo responde 404 (deletado)', async () => {
    prisma.repository.findMany.mockResolvedValue([{ id: 'r1', githubId: 111, owner: 'a', name: 'b' }]);
    github.getRepositoryById.mockRejectedValue(new GithubNotFoundError('111'));

    const summary = await service.collectDaily();

    expect(summary.reposFailed).toBe(1);
    expect(summary.reposOk).toBe(0);
    expect(prisma.repository.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'r1' }, data: expect.objectContaining({ active: false }) }),
    );
  });

  it('marca active=false quando o repo responde 451 (bloqueio legal)', async () => {
    prisma.repository.findMany.mockResolvedValue([{ id: 'r1', githubId: 111, owner: 'a', name: 'b' }]);
    github.getRepositoryById.mockRejectedValue(new GithubGoneError('111'));

    const summary = await service.collectDaily();

    expect(prisma.repository.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ active: false }) }),
    );
    expect(summary.reposFailed).toBe(1);
  });

  it('erro genérico incrementa fetchErrorCount em vez de desativar o repo', async () => {
    prisma.repository.findMany.mockResolvedValue([{ id: 'r1', githubId: 111, owner: 'a', name: 'b' }]);
    github.getRepositoryById.mockRejectedValue(new Error('ECONNRESET'));

    await service.collectDaily();

    expect(prisma.repository.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'r1' },
        data: expect.objectContaining({ fetchErrorCount: { increment: 1 } }),
      }),
    );
  });

  it('um repo falhando não impede a coleta dos demais', async () => {
    prisma.repository.findMany.mockResolvedValue([
      { id: 'r1', githubId: 1, owner: 'a', name: 'one' },
      { id: 'r2', githubId: 2, owner: 'b', name: 'two' },
    ]);
    github.getRepositoryById.mockImplementation((id: number) =>
      id === 1 ? Promise.reject(new GithubNotFoundError('1')) : Promise.resolve(makeRepoData({ githubId: 2 })),
    );

    const summary = await service.collectDaily();

    expect(summary.reposProcessed).toBe(2);
    expect(summary.reposOk).toBe(1);
    expect(summary.reposFailed).toBe(1);
  });

  it('run fica PARTIAL quando há sucesso e falha misturados', async () => {
    prisma.repository.findMany.mockResolvedValue([
      { id: 'r1', githubId: 1, owner: 'a', name: 'one' },
      { id: 'r2', githubId: 2, owner: 'b', name: 'two' },
    ]);
    github.getRepositoryById.mockImplementation((id: number) =>
      id === 1 ? Promise.reject(new GithubNotFoundError('1')) : Promise.resolve(makeRepoData({ githubId: 2 })),
    );

    await service.collectDaily();

    expect(prisma.collectorRun.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'PARTIAL' }) }),
    );
  });

  it('pausa a coleta inteira ao proteger cota, sem marcar repos como falhos', async () => {
    prisma.repository.findMany.mockResolvedValue([{ id: 'r1', githubId: 1 }, { id: 'r2', githubId: 2 }]);
    github.getRepositoryById.mockRejectedValue(new GithubRateLimitError(new Date(Date.now() + 60000)));
    const summary = await service.collectDaily();
    expect(summary.paused).toBe(true);
    expect(summary.reposFailed).toBe(0);
    expect(github.getRepositoryById).toHaveBeenCalledTimes(1);
    expect(prisma.repository.update).not.toHaveBeenCalled();
    expect(prisma.collectorRun.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: 'PARTIAL' }) }));
  });

  it('ignora cron/CLI concorrente quando outro processo possui o lease', async () => {
    service = new CollectorService(prisma as any, github as any, scoring as any, { acquire: jest.fn().mockResolvedValue(null), release: jest.fn() } as any);
    expect((await service.collectDaily()).skipped).toBe(true);
    expect(github.getRepositoryById).not.toHaveBeenCalled();
  });
});

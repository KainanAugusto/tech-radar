import { Prisma } from '@prisma/client';
import { ScoringService } from './scoring.service';

function makePrismaMock() {
  return {
    repository: {
      findMany: jest.fn(),
    },
    repositoryMetrics: {
      deleteMany: jest.fn().mockResolvedValue({}),
      createMany: jest.fn().mockResolvedValue({}),
    },
    $transaction: jest.fn((ops: unknown[]) => Promise.all(ops)),
  };
}

describe('ScoringService.recomputeAll', () => {
  it('carrega repos + snapshots recentes, recalcula e substitui RepositoryMetrics em 1 transação', async () => {
    const prisma = makePrismaMock();
    prisma.repository.findMany.mockResolvedValue([
      {
        id: 'r1',
        archived: false,
        active: true,
        pushedAt: new Date('2026-08-15T00:00:00Z'),
        snapshots: [
          { date: new Date('2026-07-18T00:00:00Z'), stars: 900, forks: 90, contributors: 10, commits30d: 20, openIssuesAndPrs: 5 },
          { date: new Date('2026-08-17T00:00:00Z'), stars: 1000, forks: 100, contributors: 12, commits30d: 25, openIssuesAndPrs: 6 },
        ],
      },
    ]);

    const service = new ScoringService(prisma as any);
    const result = await service.recomputeAll(new Date('2026-08-18T00:00:00Z'));

    expect(result.reposScored).toBe(1);
    expect(prisma.repositoryMetrics.deleteMany).toHaveBeenCalledWith({});
    expect(prisma.repositoryMetrics.createMany).toHaveBeenCalledTimes(1);

    const [{ data }] = prisma.repositoryMetrics.createMany.mock.calls[0];
    expect(data).toHaveLength(1);
    // snapshots de 2026-07-18 a 2026-08-17: span de 30 dias -> FULL
    expect(data[0]).toMatchObject({ repositoryId: 'r1', stars: 1000, historyQuality: 'FULL' });
  });

  it('inclui repos inativos/arquivados no recálculo — filtro de listagem é responsabilidade de outra camada', async () => {
    const prisma = makePrismaMock();
    prisma.repository.findMany.mockResolvedValue([
      { id: 'r1', archived: true, active: false, pushedAt: null, snapshots: [] },
    ]);

    const service = new ScoringService(prisma as any);
    await service.recomputeAll(new Date('2026-08-18T00:00:00Z'));

    // findMany não deve filtrar por active/archived
    expect(prisma.repository.findMany).toHaveBeenCalledWith(
      expect.not.objectContaining({ where: expect.anything() }),
    );
  });

  it('filtra snapshots por uma janela de lookback (não carrega o histórico inteiro)', async () => {
    const prisma = makePrismaMock();
    prisma.repository.findMany.mockResolvedValue([]);

    const service = new ScoringService(prisma as any);
    await service.recomputeAll(new Date('2026-08-18T00:00:00Z'));

    const [{ select }] = prisma.repository.findMany.mock.calls[0];
    expect(select.snapshots.where.date.gte).toBeInstanceOf(Date);
  });

  it('scoreComponents ausente vira o sentinel Prisma.JsonNull (SQL NULL), não o literal JSON "null"', () => {
    // Prisma exige Prisma.JsonNull para um campo Json? — passar `null` puro
    // é erro de tipo (o compilador já pegou isso uma vez: TS2322).
    expect(Prisma.JsonNull).not.toBeNull();
    expect(String(Prisma.JsonNull)).toBe('Prisma.JsonNull');
  });

  it('repo sem histórico (BUILDING) persiste scoreComponents como Prisma.JsonNull', async () => {
    const prisma = makePrismaMock();
    prisma.repository.findMany.mockResolvedValue([
      { id: 'r1', archived: false, active: true, pushedAt: null, snapshots: [] },
    ]);

    const service = new ScoringService(prisma as any);
    await service.recomputeAll(new Date('2026-08-18T00:00:00Z'));

    const [{ data }] = prisma.repositoryMetrics.createMany.mock.calls[0];
    expect(data[0].scoreComponents).toBe(Prisma.JsonNull);
    expect(data[0].historyQuality).toBe('BUILDING');
  });
});

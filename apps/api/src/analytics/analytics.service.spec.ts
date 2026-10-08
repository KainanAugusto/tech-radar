import { AnalyticsService } from './analytics.service';
import type { PrismaService } from '../prisma/prisma.service';
function prismaWithDates(dates: Date[]) {
  return {
    repository: {
      count: jest.fn().mockResolvedValue(2),
      findFirst: jest.fn().mockResolvedValue({ firstSeenAt: new Date('2020-01-01') }),
      findMany: jest.fn().mockResolvedValue([{ language: 'TypeScript' }]),
    },
    snapshot: {
      count: jest.fn().mockResolvedValue(dates.length * 2),
      aggregate: jest
        .fn()
        .mockResolvedValue({ _min: { date: dates[0] ?? null }, _max: { date: dates.at(-1) ?? null } }),
      groupBy: jest.fn().mockResolvedValue(dates.map((date) => ({ date }))),
    },
    collectorRun: { findFirst: jest.fn().mockResolvedValue(null) },
  };
}
describe('history coverage stats', () => {
  it('reports observed collection dates independently of registration age and missing days', async () => {
    const prisma = prismaWithDates([new Date('2026-08-21'), new Date('2026-08-28')]);
    const stats = await new AnalyticsService(prisma as unknown as PrismaService).getStats();
    expect(stats.collectionDays).toBe(2);
    expect(stats.historySpanDays).toBe(8);
    expect(stats.latestSnapshotAt).toBe('2026-08-28T00:00:00.000Z');
    expect(stats.trackingSinceDays).toBeGreaterThan(8);
  });
  it('preserves absence of data and counts a single observed day inclusively', async () => {
    for (const dates of [[], [new Date('2026-08-21')]]) {
      const stats = await new AnalyticsService(prismaWithDates(dates) as unknown as PrismaService).getStats();
      expect(stats.collectionDays).toBe(dates.length);
      expect(stats.historySpanDays).toBe(dates.length);
      expect(stats.latestSnapshotAt).toBe(dates[0]?.toISOString() ?? null);
    }
  });
});

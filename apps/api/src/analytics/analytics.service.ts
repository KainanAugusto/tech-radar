import { Inject, Injectable } from '@nestjs/common';
import type { LanguageStat, RepositorySummary, Stats } from '@tech-radar/shared';
import { PrismaService } from '../prisma/prisma.service';
import { toRepositorySummary } from '../repositories/repository.mapper';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Linguagem só aparece com >= 3 repos monitorados — mediana de 1-2 é anedota (REGRAS-DE-NEGOCIO § 7). */
const LANGUAGE_MIN_TRACKED_COUNT = 3;

interface LanguageStatRow {
  language: string;
  trackedCount: bigint;
  medianStarsPct30: number | null;
  medianGrowthScore: number | null;
  totalStars: bigint;
}

@Injectable()
export class AnalyticsService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async getStats(): Promise<Stats> {
    const [reposTracked, snapshotsTotal, lastRun, earliestRepo, languages, snapshotRange, collectionDates] =
      await Promise.all([
        this.prisma.repository.count({ where: { active: true } }),
        this.prisma.snapshot.count(),
        this.prisma.collectorRun.findFirst({ where: { kind: 'DAILY_SNAPSHOT' }, orderBy: { startedAt: 'desc' } }),
        this.prisma.repository.findFirst({
          where: { active: true },
          orderBy: { firstSeenAt: 'asc' },
          select: { firstSeenAt: true },
        }),
        this.prisma.repository.findMany({
          where: { active: true, language: { not: null } },
          select: { language: true },
          distinct: ['language'],
        }),
        this.prisma.snapshot.aggregate({ _min: { date: true }, _max: { date: true } }),
        this.prisma.snapshot.groupBy({ by: ['date'] }),
      ]);

    const trackingSinceDays = earliestRepo
      ? Math.floor((Date.now() - earliestRepo.firstSeenAt.getTime()) / MS_PER_DAY)
      : 0;

    return {
      reposTracked,
      snapshotsTotal,
      lastCollectAt: lastRun?.finishedAt ? lastRun.finishedAt.toISOString() : null,
      lastCollectStatus: (lastRun?.status as Stats['lastCollectStatus']) ?? null,
      trackingSinceDays,
      collectionDays: collectionDates.length,
      historySpanDays:
        snapshotRange._min.date && snapshotRange._max.date
          ? Math.floor((snapshotRange._max.date.getTime() - snapshotRange._min.date.getTime()) / MS_PER_DAY) + 1
          : 0,
      latestSnapshotAt: snapshotRange._max.date?.toISOString() ?? null,
      languagesTracked: languages.length,
    };
  }

  async getTrending(window: 7 | 30, limit: number): Promise<RepositorySummary[]> {
    const deltaField = window === 7 ? 'starsDelta7' : 'starsDelta30';

    const repos = await this.prisma.repository.findMany({
      where: {
        active: true,
        archived: false,
        metrics: { is: { historyQuality: { not: 'BUILDING' } } },
      },
      include: { metrics: true },
      orderBy: [
        { metrics: { growthScore: { sort: 'desc', nulls: 'last' } } },
        { metrics: { [deltaField]: { sort: 'desc', nulls: 'last' } } },
        // `stars` é NOT NULL no schema — não aceita (nem precisa de) nulls:'last'
        { metrics: { stars: 'desc' } },
      ],
      take: limit,
    });

    return repos.map(toRepositorySummary);
  }

  async getHiddenGems(limit: number): Promise<RepositorySummary[]> {
    const repos = await this.prisma.repository.findMany({
      where: {
        active: true,
        archived: false,
        metrics: { is: { hiddenGemScore: { not: null } } },
      },
      include: { metrics: true },
      orderBy: [
        { metrics: { hiddenGemScore: { sort: 'desc', nulls: 'last' } } },
        { metrics: { growthScore: { sort: 'desc', nulls: 'last' } } },
      ],
      take: limit,
    });

    return repos.map(toRepositorySummary);
  }

  /**
   * Mediana não existe no Prisma — único lugar do projeto com SQL cru
   * (MODELO-DE-DADOS.md), e é por isso: um outlier não pode sequestrar a
   * barra de uma linguagem inteira (REGRAS-DE-NEGOCIO § 7).
   */
  async getLanguages(): Promise<LanguageStat[]> {
    const rows = await this.prisma.$queryRaw<LanguageStatRow[]>`
      SELECT
        r.language AS language,
        COUNT(*)::bigint AS "trackedCount",
        PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY m."starsPct30") AS "medianStarsPct30",
        PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY m."growthScore") AS "medianGrowthScore",
        COALESCE(SUM(m.stars), 0)::bigint AS "totalStars"
      FROM "Repository" r
      LEFT JOIN "RepositoryMetrics" m ON m."repositoryId" = r.id
      WHERE r.active = true AND r.language IS NOT NULL
      GROUP BY r.language
      HAVING COUNT(*) >= ${LANGUAGE_MIN_TRACKED_COUNT}
      ORDER BY "trackedCount" DESC
    `;

    return rows.map((row) => ({
      language: row.language,
      trackedCount: Number(row.trackedCount),
      medianStarsPct30: row.medianStarsPct30,
      medianGrowthScore: row.medianGrowthScore,
      totalStars: Number(row.totalStars),
    }));
  }
}

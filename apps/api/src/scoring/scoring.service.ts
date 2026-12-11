import { Inject, Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { computeAllMetrics } from './scoring.engine';
import { MS_PER_DAY } from './constants';
import type { RepoInput } from './scoring.types';

/**
 * Folga generosa sobre a maior janela usada (30d × tolerância 1,5 = 45d) —
 * carregar mais histórico que isso não muda nenhum cálculo, só custaria
 * I/O à toa.
 */
const SNAPSHOT_LOOKBACK_DAYS = 100;

@Injectable()
export class ScoringService {
  private readonly logger = new Logger(ScoringService.name);

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  /**
   * Recalcula `RepositoryMetrics` para TODO o conjunto (REGRAS-DE-NEGOCIO.md §8 — não
   * existe "recalcular um repo isolado"). Inclui repos inativos/arquivados
   * de propósito: a listagem (Trending/Hidden Gems) já filtra por
   * `active`/`archived` — não há motivo para apagar o último score
   * conhecido de um repo que saiu do ar.
   *
   * Substituição inteira em 1 transação: nunca existe um instante com
   * ranking parcialmente atualizado servido pela API.
   */
  async recomputeAll(now: Date = new Date()): Promise<{ reposScored: number }> {
    const cutoff = new Date(now.getTime() - SNAPSHOT_LOOKBACK_DAYS * MS_PER_DAY);

    const repos = await this.prisma.repository.findMany({
      select: {
        id: true,
        archived: true,
        active: true,
        pushedAt: true,
        snapshots: {
          where: { date: { gte: cutoff } },
          select: {
            date: true,
            stars: true,
            forks: true,
            contributors: true,
            commits30d: true,
            openIssuesAndPrs: true,
            watchers: true,
          },
        },
      },
    });

    const repoInputs: RepoInput[] = repos.map((r) => ({
      repositoryId: r.id,
      archived: r.archived,
      active: r.active,
      pushedAt: r.pushedAt,
      snapshots: r.snapshots,
    }));

    const results = computeAllMetrics(repoInputs, now);

    const rows: Prisma.RepositoryMetricsCreateManyInput[] = results.map((r) => ({
      repositoryId: r.repositoryId,
      computedAt: r.computedAt,
      stars: r.stars,
      forks: r.forks,
      contributors: r.contributors,
      openIssuesAndPrs: r.openIssuesAndPrs,
      commits30d: r.commits30d,
      watchers: r.watchers,
      starsDelta7: r.starsDelta7,
      starsDelta30: r.starsDelta30,
      starsPct30: r.starsPct30,
      forksDelta30: r.forksDelta30,
      contributorsDelta30: r.contributorsDelta30,
      starsRate7: r.starsRate7,
      starsRate30: r.starsRate30,
      forksRate30: r.forksRate30,
      contributorsRate30: r.contributorsRate30,
      growthScore: r.growthScore,
      momentumScore: r.momentumScore,
      hiddenGemScore: r.hiddenGemScore,
      daysTracked: r.daysTracked,
      historyQuality: r.historyQuality,
      scoreComponents: r.scoreComponents === null ? Prisma.JsonNull : (r.scoreComponents as unknown as Prisma.InputJsonValue),
    }));

    await this.prisma.$transaction([this.prisma.repositoryMetrics.deleteMany({}), this.prisma.repositoryMetrics.createMany({ data: rows })]);

    this.logger.log(`Score recalculado: ${results.length} repositórios`);
    return { reposScored: results.length };
  }
}

import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Paginated, RepositoryDetail, RepositoryHistory, RepositorySummary, SnapshotPoint, SortOption } from '@tech-radar/shared';
import { PrismaService } from '../prisma/prisma.service';
import { toRepositoryDetail, toRepositorySummary } from './repository.mapper';
import type { ListRepositoriesQueryDto } from './dto/list-repositories.dto';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

@Injectable()
export class RepositoriesService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async list(query: ListRepositoriesQueryDto): Promise<Paginated<RepositorySummary>> {
    const { search, language, category, minStars, sort, page, perPage } = query;

    const where: Prisma.RepositoryWhereInput = {
      ...(search && {
        OR: [
          { owner: { contains: search, mode: 'insensitive' } },
          { name: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
        ],
      }),
      ...(language && { language }),
      ...(category && { categories: { has: category } }),
      ...(minStars !== undefined && { metrics: { is: { stars: { gte: minStars } } } }),
    };

    const [items, total] = await Promise.all([
      this.prisma.repository.findMany({
        where,
        include: { metrics: true },
        orderBy: this.buildOrderBy(sort),
        skip: (page - 1) * perPage,
        take: perPage,
      }),
      this.prisma.repository.count({ where }),
    ]);

    return {
      items: items.map(toRepositorySummary),
      page,
      perPage,
      total,
      totalPages: Math.max(1, Math.ceil(total / perPage)),
    };
  }

  private buildOrderBy(sort: SortOption): Prisma.RepositoryOrderByWithRelationInput[] {
    switch (sort) {
      case 'growth':
        return [{ metrics: { growthScore: { sort: 'desc', nulls: 'last' } } }];
      case 'momentum':
        return [{ metrics: { momentumScore: { sort: 'desc', nulls: 'last' } } }];
      case 'stars':
        // `stars` é NOT NULL no schema — não aceita (nem precisa de) nulls:'last'
        return [{ metrics: { stars: 'desc' } }];
      case 'starsDelta':
        return [{ metrics: { starsDelta30: { sort: 'desc', nulls: 'last' } } }];
      case 'name':
        return [{ name: 'asc' }];
      default:
        return [{ metrics: { growthScore: { sort: 'desc', nulls: 'last' } } }];
    }
  }

  async getDetail(owner: string, name: string): Promise<RepositoryDetail | null> {
    const repo = await this.prisma.repository.findUnique({
      where: { owner_name: { owner, name } },
      include: { metrics: true },
    });
    return repo ? toRepositoryDetail(repo) : null;
  }

  async getHistory(owner: string, name: string, window: 30 | 90 | 365): Promise<RepositoryHistory | null> {
    const repo = await this.prisma.repository.findUnique({ where: { owner_name: { owner, name } } });
    if (!repo) return null;

    const cutoff = new Date(Date.now() - window * MS_PER_DAY);
    const snapshots = await this.prisma.snapshot.findMany({
      where: { repositoryId: repo.id, date: { gte: cutoff } },
      orderBy: { date: 'asc' },
    });

    const points: SnapshotPoint[] = snapshots.map((s) => ({
      date: s.date.toISOString().slice(0, 10),
      stars: s.stars,
      forks: s.forks,
      contributors: s.contributors,
      openIssuesAndPrs: s.openIssuesAndPrs,
      source: s.source,
    }));

    return {
      fullName: `${repo.owner}/${repo.name}`,
      window,
      points,
      hasBackfill: points.some((p) => p.source === 'BACKFILL'),
    };
  }
}

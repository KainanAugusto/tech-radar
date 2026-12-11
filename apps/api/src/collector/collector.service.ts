import { Inject, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { GithubService } from '../github/github.service';
import { GithubGoneError, GithubNotFoundError, GithubRateLimitError } from '../github/github.errors';
import { DataJobLeaseService } from '../github/data-job-lease.service';
import { todayUtcDateOnly } from '../common/dates';
import { ScoringService } from '../scoring/scoring.service';

export interface CollectOptions {
  dryRun?: boolean;
}

export interface CollectSummary {
  reposProcessed: number;
  reposOk: number;
  reposFailed: number;
  snapshotsWritten: number;
  requestsUsed: number;
  paused?: boolean;
  skipped?: boolean;
}

/** Repo mínimo que o loop de coleta precisa — evita acoplar ao tipo Prisma inteiro. */
interface CollectableRepo {
  id: string;
  githubId: number;
  owner: string;
  name: string;
}

const COURTESY_DELAY_MS = 100;

/**
 * Job diário: 3 requests por repo (repo, contributors, commits), upsert de
 * snapshot idempotente. Ao final, recomputa `RepositoryMetrics` do
 * conjunto INTEIRO via ScoringService — nunca por repo isolado
 * (ARQUITETURA.md, REGRAS-DE-NEGOCIO.md §8). Dry-run pula as duas coisas.
 */
@Injectable()
export class CollectorService {
  private readonly logger = new Logger(CollectorService.name);
  private collecting = false;

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(GithubService) private readonly github: GithubService,
    @Inject(ScoringService) private readonly scoring: ScoringService,
    @Inject(DataJobLeaseService) private readonly lease: DataJobLeaseService,
  ) {}

  async collectDaily(options: CollectOptions = {}): Promise<CollectSummary> {
    const empty = { reposProcessed: 0, reposOk: 0, reposFailed: 0, snapshotsWritten: 0, requestsUsed: 0, skipped: true };
    if (this.collecting) return empty;
    this.collecting = true;
    let owner: string | null = null;
    try {
      if (!options.dryRun) {
        owner = await this.lease.acquire();
        if (!owner) {
          this.logger.log('Coleta já em andamento; disparo ignorado.');
          return empty;
        }
      }
      return await this.collectUnlocked(options);
    } finally {
      this.collecting = false;
      if (owner) await this.lease.release(owner);
    }
  }

  private async collectUnlocked(options: CollectOptions): Promise<CollectSummary> {
    const { dryRun = false } = options;
    const today = todayUtcDateOnly();

    const repos: CollectableRepo[] = await this.prisma.repository.findMany({
      where: { active: true },
      select: { id: true, githubId: true, owner: true, name: true },
    });

    this.logger.log(`Coletando ${repos.length} repositórios ativos${dryRun ? ' [dry-run: nenhuma escrita]' : ''}`);

    const runId = dryRun ? null : await this.startRun();

    try {
      return await this.runCollection(repos, today, dryRun, runId);
    } catch (err) {
      // Sem isto, uma falha inesperada (fora do try por-repo abaixo) deixa o
      // CollectorRun travado em RUNNING para sempre — falso "coleta em
      // andamento" que nunca termina.
      if (runId) {
        await this.prisma.collectorRun
          .update({ where: { id: runId }, data: { status: 'FAILED', finishedAt: new Date() } })
          .catch(() => undefined);
      }
      throw err;
    }
  }

  private async runCollection(
    repos: CollectableRepo[],
    today: Date,
    dryRun: boolean,
    runId: string | null,
  ): Promise<CollectSummary> {
    let requestsUsed = 0;
    let reposOk = 0;
    let reposFailed = 0;
    let snapshotsWritten = 0;
    let reposProcessed = 0;
    let paused = false;
    const startedAt = Date.now();
    const requestCountBefore = this.github.getRequestCount();

    for (const repo of repos) {
      if (Date.now() - startedAt >= 50 * 60 * 1000) {
        paused = true;
        break;
      }
      reposProcessed++;
      try {
        const data = await this.github.getRepositoryById(repo.githubId, !dryRun);
        requestsUsed++;

        const contributors = await this.github.getContributorsCount(data.owner, data.name);
        const commits30d = await this.github.getCommits30dCount(data.owner, data.name);
        requestsUsed += 2;

        if (!dryRun) {
          await this.prisma.$transaction([
            this.prisma.repository.update({
              where: { id: repo.id },
              data: {
                owner: data.owner,
                name: data.name,
                description: data.description,
                homepage: data.homepage,
                language: data.language,
                archived: data.archived,
                pushedAt: data.pushedAt ? new Date(data.pushedAt) : null,
                lastFetchedAt: new Date(),
                fetchErrorCount: 0,
                lastFetchError: null,
              },
            }),
            this.prisma.snapshot.upsert({
              where: { repositoryId_date: { repositoryId: repo.id, date: today } },
              create: {
                repositoryId: repo.id,
                date: today,
                stars: data.stars,
                forks: data.forks,
                contributors,
                openIssuesAndPrs: data.openIssuesAndPrs,
                commits30d,
                watchers: data.watchers,
                source: 'LIVE',
              },
              update: {
                stars: data.stars,
                forks: data.forks,
                contributors,
                openIssuesAndPrs: data.openIssuesAndPrs,
                commits30d,
                watchers: data.watchers,
                source: 'LIVE',
              },
            }),
          ]);
        }

        reposOk++;
        snapshotsWritten++;
      } catch (err) {
        if (err instanceof GithubRateLimitError) {
          this.logger.warn(err.message);
          paused = true;
          break;
        }
        reposFailed++;
        await this.handleRepoError(repo, err, dryRun);
      }

      await this.sleep(COURTESY_DELAY_MS);
    }

    const summary: CollectSummary = {
      reposProcessed,
      reposOk,
      reposFailed,
      snapshotsWritten,
      requestsUsed: this.github.getRequestCount() - requestCountBefore || requestsUsed,
      ...(paused ? { paused: true } : {}),
    };

    this.logger.log(
      `Coleta concluída: ${reposOk} ok, ${reposFailed} falhas, ${snapshotsWritten} snapshots, ~${requestsUsed} requests`,
    );

    if (!dryRun) {
      // Sobre o conjunto inteiro, mesmo com falhas parciais — histórico
      // parcial é normal, não motivo para pular o recálculo (REGRAS-DE-NEGOCIO.md §3).
      await this.scoring.recomputeAll();
    }

    if (runId) await this.finishRun(runId, summary);

    return summary;
  }

  private async handleRepoError(repo: CollectableRepo, err: unknown, dryRun: boolean): Promise<void> {
    const message = err instanceof Error ? err.message : String(err);

    if (err instanceof GithubNotFoundError || err instanceof GithubGoneError) {
      this.logger.warn(`${repo.owner}/${repo.name} inativo: ${message}`);
      if (!dryRun) {
        await this.prisma.repository.update({
          where: { id: repo.id },
          data: { active: false, lastFetchError: message },
        });
      }
      return;
    }

    this.logger.warn(`${repo.owner}/${repo.name} falhou: ${message}`);
    if (!dryRun) {
      await this.prisma.repository.update({
        where: { id: repo.id },
        data: { fetchErrorCount: { increment: 1 }, lastFetchError: message },
      });
    }
  }

  private async startRun(): Promise<string> {
    const run = await this.prisma.collectorRun.create({
      data: { kind: 'DAILY_SNAPSHOT', status: 'RUNNING' },
    });
    return run.id;
  }

  private async finishRun(runId: string, summary: CollectSummary): Promise<void> {
    await this.prisma.collectorRun.update({
      where: { id: runId },
      data: {
        status: summary.paused ? 'PARTIAL' : summary.reposFailed === 0 ? 'SUCCESS' : summary.reposOk > 0 ? 'PARTIAL' : 'FAILED',
        finishedAt: new Date(),
        reposProcessed: summary.reposProcessed,
        reposOk: summary.reposOk,
        reposFailed: summary.reposFailed,
        snapshotsWritten: summary.snapshotsWritten,
        requestsUsed: summary.requestsUsed,
      },
    });
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

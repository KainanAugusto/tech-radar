import { Inject, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { GithubService } from '../github/github.service';
import { DataJobLeaseService } from '../github/data-job-lease.service';
import { getIsoWeekNumber } from '../common/dates';
import type { GithubSearchItem } from '../github/github.types';

export interface DiscoverOptions {
  dryRun?: boolean;
  /** Sobrescreve "agora" — usado em teste e no smoke manual. */
  at?: Date;
}

export interface DiscoverSummary {
  query: string;
  candidatesFound: number;
  candidatesFiltered: number;
  candidatesAlreadyKnown: number;
  candidatesInserted: number;
}

/**
 * Faixas de stars elegíveis a Hidden Gem (REGRAS-DE-NEGOCIO § 6). Rotaciona
 * por semana ISO para ultrapassar o teto de 1000 resultados/query da Search
 * API sem precisar guardar estado entre rodadas (ADR-0006).
 */
const STAR_BUCKETS = [
  { min: 200, max: 1000 },
  { min: 1000, max: 3000 },
  { min: 3000, max: 8000 },
];

const CREATED_WITHIN_MONTHS = [6, 12];

/** 2 páginas × 100 = até 200 candidatos por rodada (ADR-0006). */
const MAX_PAGES = 2;
const PAGE_SIZE = 100;

/** 30 req/min da Search API — folga generosa entre páginas. */
const PAGE_DELAY_MS = 2500;

/**
 * Ruído verificado com `sort=updated` (COLETA-DE-DADOS.md): listas de proxy,
 * blocklists, repos-índice. `sort=stars` já evita a maior parte; isto filtra
 * o resto.
 */
const NOISE_NAME_PATTERN = /(awesome|^list-|-list$|-index$|\bbook\b|\bdocs?\b)/i;

@Injectable()
export class DiscoveryService {
  private readonly logger = new Logger(DiscoveryService.name);

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(GithubService) private readonly github: GithubService,
    @Inject(DataJobLeaseService) private readonly lease: DataJobLeaseService,
  ) {}

  /**
   * Query determinística pela semana ISO de `at` — mesma semana sempre
   * produz a mesma query, sem precisar persistir "qual foi a última".
   */
  buildQuery(at: Date = new Date()): string {
    const week = getIsoWeekNumber(at);
    const bucket = STAR_BUCKETS[week % STAR_BUCKETS.length]!;
    const months = CREATED_WITHIN_MONTHS[week % CREATED_WITHIN_MONTHS.length]!;

    const createdAfter = new Date(at);
    createdAfter.setUTCMonth(createdAfter.getUTCMonth() - months);
    const pushedAfter = new Date(at);
    pushedAfter.setUTCDate(pushedAfter.getUTCDate() - 30);

    return [
      `stars:${bucket.min}..${bucket.max}`,
      `created:>${createdAfter.toISOString().slice(0, 10)}`,
      `pushed:>${pushedAfter.toISOString().slice(0, 10)}`,
      'is:public',
      'archived:false',
    ].join(' ');
  }

  /** Exportado para teste isolado — é a parte da lógica com mais chance de ajuste fino. */
  isNoise(item: GithubSearchItem): boolean {
    if (item.isFork) return true;
    if (!item.language) return true;
    if (!item.description) return true;
    if (NOISE_NAME_PATTERN.test(item.name)) return true;
    return false;
  }

  async discoverWeekly(options: DiscoverOptions = {}): Promise<DiscoverSummary> {
    const owner = options.dryRun ? null : await this.lease.acquire();
    if (!options.dryRun && !owner) {
      this.logger.log('Coleta GitHub em andamento; discovery adiado.');
      return { query: this.buildQuery(options.at), candidatesFound: 0, candidatesFiltered: 0, candidatesAlreadyKnown: 0, candidatesInserted: 0 };
    }
    try {
      return await this.discoverUnlocked(options);
    } finally {
      if (owner) await this.lease.release(owner);
    }
  }

  private async discoverUnlocked(options: DiscoverOptions): Promise<DiscoverSummary> {
    const { dryRun = false, at = new Date() } = options;
    const query = this.buildQuery(at);
    this.logger.log(`Discovery query: ${query}${dryRun ? ' [dry-run]' : ''}`);

    let candidatesFound = 0;
    let candidatesFiltered = 0;
    let candidatesAlreadyKnown = 0;
    let candidatesInserted = 0;

    for (let page = 1; page <= MAX_PAGES; page++) {
      const { items, totalCount } = await this.github.searchRepositories(query, page, PAGE_SIZE);
      if (page === 1) this.logger.log(`total_count da query: ${totalCount}`);
      if (items.length === 0) break;

      candidatesFound += items.length;

      for (const item of items) {
        if (this.isNoise(item)) {
          candidatesFiltered++;
          continue;
        }

        const existing = await this.prisma.repository.findUnique({ where: { githubId: item.githubId } });
        if (existing) {
          candidatesAlreadyKnown++;
          continue;
        }

        if (!dryRun) {
          await this.prisma.repository.create({
            data: {
              githubId: item.githubId,
              owner: item.owner,
              name: item.name,
              description: item.description,
              url: item.url,
              language: item.language,
              categories: [], // curadoria humana, nunca inferida (ADR-0006)
              source: 'DISCOVERED',
              archived: item.archived,
              active: true,
              pushedAt: item.pushedAt ? new Date(item.pushedAt) : null,
            },
          });
        }
        candidatesInserted++;
      }

      if (page < MAX_PAGES) await this.sleep(PAGE_DELAY_MS);
    }

    this.logger.log(
      `Discovery concluído: ${candidatesFound} candidatos, ${candidatesFiltered} filtrados, ` +
        `${candidatesAlreadyKnown} já conhecidos, ${candidatesInserted} inseridos`,
    );

    return { query, candidatesFound, candidatesFiltered, candidatesAlreadyKnown, candidatesInserted };
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

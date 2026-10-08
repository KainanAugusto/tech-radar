import { Inject, Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { loadEnv } from '../config/env';
import { parseLastPageFromLinkHeader } from './link-header';
import { computeBackoffDelay } from './retry';
import { parseRepoResponse, parseSearchItem } from './github.parse';
import { GithubGoneError, GithubNotFoundError, GithubRateLimitError } from './github.errors';
import type { GithubRepoData, GithubSearchResult } from './github.types';

const API_BASE = 'https://api.github.com';
const MAX_ATTEMPTS = 3;

/**
 * Cliente HTTP para a GitHub API. Auth, retry/backoff e rate limit vivem
 * aqui; parsing de payload vive em github.parse.ts; decisão de negócio
 * (o que fazer com 404, como sincronizar rename) vive no chamador
 * (collector/seed/discovery). Ver docs/COLETA-DE-DADOS.md.
 */
@Injectable()
export class GithubService {
  private readonly logger = new Logger(GithubService.name);
  private pending: Promise<void> = Promise.resolve();
  private blockedUntil = 0;
  private requestsUsed = 0;

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  getRequestCount(): number {
    return this.requestsUsed;
  }

  private headers(): Record<string, string> {
    const { GITHUB_TOKEN } = loadEnv();
    return {
      Authorization: `Bearer ${GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2026-03-10',
    };
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * GET com retry/backoff e espera de rate limit. Não decide o que fazer com
   * 404/451 — isso é específico de cada chamador.
   */
  private async request(path: string, etag?: string): Promise<Response> {
    // GitHub recomenda requisições seriais para evitar limites secundários.
    const run = this.pending.then(() => this.requestAttempt(path, etag));
    this.pending = run.then(() => undefined, () => undefined);
    return run;
  }

  private async requestAttempt(path: string, etag?: string): Promise<Response> {
    let lastError: unknown;
    const { GITHUB_REQUEST_TIMEOUT_MS, GITHUB_RATE_RESERVE } = loadEnv();

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      if (Date.now() < this.blockedUntil) throw new GithubRateLimitError(new Date(this.blockedUntil));
      let response: Response;
      try {
        this.requestsUsed++;
        response = await fetch(`${API_BASE}${path}`, {
          headers: { ...this.headers(), ...(etag ? { 'If-None-Match': etag } : {}) },
          signal: AbortSignal.timeout(GITHUB_REQUEST_TIMEOUT_MS),
        });
      } catch (err) {
        lastError = err;
        const delay = computeBackoffDelay(attempt, { baseDelayMs: 500, maxDelayMs: 30_000 });
        this.logger.warn(`Erro de rede em ${path} (tentativa ${attempt}/${MAX_ATTEMPTS}): ${String(err)}`);
        if (attempt < MAX_ATTEMPTS) await this.sleep(delay);
        continue;
      }

      const remainingHeader = response.headers.get('x-ratelimit-remaining');
      const resetHeader = response.headers.get('x-ratelimit-reset');
      const resetMs = resetHeader && Number.isFinite(Number(resetHeader))
        ? Number(resetHeader) * 1000 + 1000
        : Date.now() + 60_000;
      const limitHeader = response.headers.get('x-ratelimit-limit');
      const reserve = limitHeader ? Math.min(GITHUB_RATE_RESERVE, Math.max(1, Math.floor(Number(limitHeader) * 0.02))) : GITHUB_RATE_RESERVE;
      if (remainingHeader !== null && Number(remainingHeader) <= reserve) {
        this.blockedUntil = Math.max(Date.now() + 1000, resetMs);
      }

      if (response.status === 403 || response.status === 429) {
        const retrySeconds = Number(response.headers.get('retry-after') ?? 60);
        this.blockedUntil = Math.max(this.blockedUntil, Date.now() + Math.max(60, retrySeconds || 60) * 1000);
        await response.body?.cancel();
        // O job encerra sem bloquear HTTP/cron até o próximo intervalo.
        throw new GithubRateLimitError(new Date(this.blockedUntil));
      }

      if (response.status >= 500) {
        await response.body?.cancel();
        const delay = computeBackoffDelay(attempt, { baseDelayMs: 500, maxDelayMs: 30_000 });
        this.logger.warn(`${response.status} em ${path} (tentativa ${attempt}/${MAX_ATTEMPTS}). Aguardando ${delay}ms.`);
        if (attempt < MAX_ATTEMPTS) await this.sleep(delay);
        continue;
      }

      return response;
    }

    throw lastError instanceof Error ? lastError : new Error(`Falha após ${MAX_ATTEMPTS} tentativas em ${path}`);
  }

  /**
   * Uso diário (repo já conhecido). Por ID — nunca precisa lidar com rename:
   * o endpoint resolve pelo identificador imutável e `full_name` na resposta
   * já reflete o nome atual. Verificado contra a API real (2026-08-18).
   */
  async getRepositoryById(githubId: number, persistCache = true): Promise<GithubRepoData> {
    const cached = await this.prisma.githubRepositoryCache.findUnique({ where: { githubId } });
    const response = await this.request(`/repositories/${githubId}`, cached?.etag);

    if (response.status === 304 && cached) {
      if (persistCache) await this.prisma.githubRepositoryCache.update({ where: { githubId }, data: { fetchedAt: new Date() } });
      return cached.data as unknown as GithubRepoData;
    }

    if (response.status === 404) throw new GithubNotFoundError(String(githubId));
    if (response.status === 451) throw new GithubGoneError(String(githubId));
    if (!response.ok) throw new Error(`GET /repositories/${githubId} -> ${response.status}`);

    const data = parseRepoResponse((await response.json()) as Record<string, unknown>);
    const etag = response.headers.get('etag');
    if (etag && persistCache) {
      await this.prisma.githubRepositoryCache.upsert({
        where: { githubId },
        create: { githubId, etag, data: data as unknown as Prisma.InputJsonValue },
        update: { etag, data: data as unknown as Prisma.InputJsonValue, fetchedAt: new Date() },
      });
    }
    return data;
  }

  /**
   * Uso único: resolução no seed, quando só temos owner/name (repos.yaml
   * não tem githubId ainda). Segue redirect de rename automaticamente
   * (fetch segue 301 por padrão) — full_name na resposta já é o atual.
   */
  async getRepositoryByOwnerName(owner: string, name: string): Promise<GithubRepoData> {
    const response = await this.request(`/repos/${owner}/${name}`);

    if (response.status === 404) throw new GithubNotFoundError(`${owner}/${name}`);
    if (response.status === 451) throw new GithubGoneError(`${owner}/${name}`);
    if (!response.ok) throw new Error(`GET /repos/${owner}/${name} -> ${response.status}`);

    return parseRepoResponse((await response.json()) as Record<string, unknown>);
  }

  /**
   * 1 request via header Link (docs/COLETA-DE-DADOS.md). Retorna `null` em
   * qualquer falha — contributors é aproximado por natureza (schema já
   * modela como nullable), então uma falha aqui não deve derrubar a coleta
   * do resto do repo.
   */
  async getContributorsCount(owner: string, name: string): Promise<number | null> {
    try {
      const response = await this.request(`/repos/${owner}/${name}/contributors?per_page=1&anon=false`);
      if (response.status === 204) return 0;
      if (!response.ok) return null;

      const last = parseLastPageFromLinkHeader(response.headers.get('link'));
      if (last !== null) return last;

      const body = (await response.json()) as unknown[];
      return Array.isArray(body) ? body.length : null;
    } catch (err) {
      if (err instanceof GithubRateLimitError) throw err;
      this.logger.warn(`getContributorsCount(${owner}/${name}) falhou: ${String(err)}`);
      return null;
    }
  }

  /** Mesma técnica, para o componente de atividade do score (Fase 2). */
  async getCommits30dCount(owner: string, name: string): Promise<number | null> {
    try {
      const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      const response = await this.request(`/repos/${owner}/${name}/commits?since=${since}&per_page=1`);
      if (response.status === 409) return 0; // repositório vazio, sem commits
      if (!response.ok) return null;

      const last = parseLastPageFromLinkHeader(response.headers.get('link'));
      if (last !== null) return last;

      const body = (await response.json()) as unknown[];
      return Array.isArray(body) ? body.length : null;
    } catch (err) {
      if (err instanceof GithubRateLimitError) throw err;
      this.logger.warn(`getCommits30dCount(${owner}/${name}) falhou: ${String(err)}`);
      return null;
    }
  }

  /**
   * Search API — limite próprio de 30 req/min e teto de 1000 resultados por
   * query (não o rate limit geral de 5000/h). Usado só pelo discovery
   * semanal. `sort=stars` de propósito — `sort=updated` traz ruído
   * (blocklists, listas de proxy). Ver ADR-0006.
   */
  async searchRepositories(query: string, page = 1, perPage = 100): Promise<GithubSearchResult> {
    const params = new URLSearchParams({
      q: query,
      sort: 'stars',
      order: 'desc',
      per_page: String(perPage),
      page: String(page),
    });

    const response = await this.request(`/search/repositories?${params.toString()}`);
    if (!response.ok) throw new Error(`GET /search/repositories -> ${response.status}`);

    const body = (await response.json()) as { items: Record<string, unknown>[]; total_count: number };
    return {
      items: body.items.map(parseSearchItem),
      totalCount: body.total_count,
    };
  }
}

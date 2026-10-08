import { isPortfolioDemo } from './demo-mode';
import { readDemoSnapshot } from './demo-snapshot';
import type {
  LanguageStat,
  Paginated,
  RepositoryDetail,
  RepositoryHistory,
  RepositorySummary,
  Stats,
} from '@tech-radar/shared';

/** Cache curto só sobre a API local. Visitantes nunca consomem cota do GitHub. */
const REVALIDATE_SECONDS = 60;

/**
 * RSC roda no servidor, dentro da rede docker, e resolve o hostname do
 * serviço (`API_URL_INTERNAL`). O browser do usuário não conhece esse
 * hostname e precisa da URL pública (`NEXT_PUBLIC_API_URL`). São variáveis
 * DIFERENTES de propósito — ver docs/ARQUITETURA.md.
 */
function getApiBaseUrl(): string {
  if (typeof window === 'undefined') {
    return process.env.API_URL_INTERNAL ?? 'http://localhost:3001';
  }
  return process.env.NEXT_PUBLIC_API_URL ?? `${window.location.origin}${process.env.NEXT_PUBLIC_PORTFOLIO_BASE_PATH ?? ''}`;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function apiFetch<T>(path: string, params?: Record<string, unknown>): Promise<T> {
  const url = new URL(`${getApiBaseUrl().replace(/\/$/, '')}${path}`);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
  }

  const response = await fetch(url.toString(), {
    next: { revalidate: REVALIDATE_SECONDS },
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) {
    throw new ApiError(response.status, `GET ${path} -> ${response.status}`);
  }

  return response.json() as Promise<T>;
}

/** `null` em 404 — deixa a página decidir (`notFound()`, empty state etc.), não estoura. */
async function apiFetchNullable404<T>(path: string, params?: Record<string, unknown>): Promise<T | null> {
  try {
    return await apiFetch<T>(path, params);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}

export async function getStats(): Promise<Stats> {
  if (isPortfolioDemo) return (await readDemoSnapshot()).stats;
  return apiFetch<Stats>('/api/stats');
}

export async function getTrending(window: 7 | 30 = 30, limit = 20): Promise<RepositorySummary[]> {
  if (isPortfolioDemo) {
    return ((await readDemoSnapshot()).trending[window] ?? []).slice(0, limit);
  }
  return apiFetch<RepositorySummary[]>('/api/trending', { window, limit });
}

export async function getHiddenGems(limit = 10): Promise<RepositorySummary[]> {
  if (isPortfolioDemo) {
    return (await readDemoSnapshot()).gems.slice(0, limit);
  }
  return apiFetch<RepositorySummary[]>('/api/hidden-gems', { limit });
}

export async function getLanguages(): Promise<LanguageStat[]> {
  if (isPortfolioDemo) {
    return (await readDemoSnapshot()).languages;
  }
  return apiFetch<LanguageStat[]>('/api/languages');
}

export interface ListRepositoriesParams {
  [key: string]: unknown;
  search?: string;
  language?: string;
  category?: string;
  minStars?: number;
  sort?: string;
  page?: number;
  perPage?: number;
}

export async function listRepositories(params: ListRepositoriesParams = {}): Promise<Paginated<RepositorySummary>> {
  if (isPortfolioDemo) {
    const snapshot = await readDemoSnapshot();
    const page = params.page ?? 1,
      perPage = params.perPage ?? 25;
    return {
      items: snapshot.repositories.slice((page - 1) * perPage, page * perPage),
      page,
      perPage,
      total: snapshot.repositories.length,
      totalPages: Math.max(1, Math.ceil(snapshot.repositories.length / perPage)),
    };
  }
  return apiFetch<Paginated<RepositorySummary>>('/api/repositories', params);
}

export async function getRepository(owner: string, name: string): Promise<RepositoryDetail | null> {
  if (isPortfolioDemo) {
    return (await readDemoSnapshot()).details[`${owner}/${name}`] ?? null;
  }
  return apiFetchNullable404<RepositoryDetail>(`/api/repositories/${owner}/${name}`);
}

export async function getRepositoryHistory(
  owner: string,
  name: string,
  window: 30 | 90 | 365 = 30,
): Promise<RepositoryHistory | null> {
  if (isPortfolioDemo) {
    const history = (await readDemoSnapshot()).history[`${owner}/${name}`];
    return history ? { ...history, window } : null;
  }
  return apiFetchNullable404<RepositoryHistory>(`/api/repositories/${owner}/${name}/history`, { window });
}

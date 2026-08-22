import type {
  LanguageStat,
  Paginated,
  RepositoryDetail,
  RepositoryHistory,
  RepositorySummary,
  Stats,
} from '@tech-radar/shared';

/** Dado muda 1x/dia — 30min de cache é conservador (docs/API.md, docs/ARQUITETURA.md). */
const REVALIDATE_SECONDS = 1800;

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
  return process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';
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
  const url = new URL(path, getApiBaseUrl());
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
  }

  const response = await fetch(url.toString(), {
    next: { revalidate: REVALIDATE_SECONDS },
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

export function getStats(): Promise<Stats> {
  return apiFetch<Stats>('/api/stats');
}

export function getTrending(window: 7 | 30 = 30, limit = 20): Promise<RepositorySummary[]> {
  return apiFetch<RepositorySummary[]>('/api/trending', { window, limit });
}

export function getHiddenGems(limit = 10): Promise<RepositorySummary[]> {
  return apiFetch<RepositorySummary[]>('/api/hidden-gems', { limit });
}

export function getLanguages(): Promise<LanguageStat[]> {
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

export function listRepositories(params: ListRepositoriesParams = {}): Promise<Paginated<RepositorySummary>> {
  return apiFetch<Paginated<RepositorySummary>>('/api/repositories', params);
}

export function getRepository(owner: string, name: string): Promise<RepositoryDetail | null> {
  return apiFetchNullable404<RepositoryDetail>(`/api/repositories/${owner}/${name}`);
}

export function getRepositoryHistory(
  owner: string,
  name: string,
  window: 30 | 90 | 365 = 30,
): Promise<RepositoryHistory | null> {
  return apiFetchNullable404<RepositoryHistory>(`/api/repositories/${owner}/${name}/history`, { window });
}

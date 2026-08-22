import type { GithubRepoData, GithubSearchItem } from './github.types';

/**
 * Separado do serviço HTTP de propósito: parsing é função pura, testável com
 * fixture literal, sem mockar fetch.
 */
export function parseRepoResponse(body: Record<string, unknown>): GithubRepoData {
  const fullName = String(body.full_name ?? '');
  const [owner = '', name = ''] = fullName.split('/');

  return {
    githubId: Number(body.id),
    owner,
    name,
    description: (body.description as string | null) ?? null,
    url: String(body.html_url),
    homepage: (body.homepage as string | null) || null,
    language: (body.language as string | null) ?? null,
    stars: Number(body.stargazers_count ?? 0),
    forks: Number(body.forks_count ?? 0),
    openIssuesAndPrs: Number(body.open_issues_count ?? 0),
    watchers: Number(body.subscribers_count ?? 0),
    archived: Boolean(body.archived),
    pushedAt: (body.pushed_at as string | null) ?? null,
    githubCreatedAt: (body.created_at as string | null) ?? null,
  };
}

export function parseSearchItem(item: Record<string, unknown>): GithubSearchItem {
  const owner = item.owner as Record<string, unknown> | undefined;

  return {
    githubId: Number(item.id),
    owner: String(owner?.login ?? ''),
    name: String(item.name ?? ''),
    description: (item.description as string | null) ?? null,
    url: String(item.html_url ?? ''),
    language: (item.language as string | null) ?? null,
    stars: Number(item.stargazers_count ?? 0),
    isFork: Boolean(item.fork),
    archived: Boolean(item.archived),
    pushedAt: (item.pushed_at as string | null) ?? null,
  };
}

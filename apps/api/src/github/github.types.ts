/**
 * Owner/name aqui são sempre extraídos de `full_name` da resposta — ou seja,
 * sempre o valor ATUAL, mesmo que a chamada tenha sido feita por githubId.
 * O chamador (seed, collector) é quem decide se precisa sincronizar isso de
 * volta no banco. Ver docs/COLETA-DE-DADOS.md.
 */
export interface GithubRepoData {
  githubId: number;
  owner: string;
  name: string;
  description: string | null;
  url: string;
  homepage: string | null;
  language: string | null;
  stars: number;
  forks: number;
  /** Inclui PRs — ADR-0002. */
  openIssuesAndPrs: number;
  watchers: number;
  archived: boolean;
  pushedAt: string | null;
  githubCreatedAt: string | null;
}

export interface GithubSearchItem {
  githubId: number;
  owner: string;
  name: string;
  description: string | null;
  url: string;
  language: string | null;
  stars: number;
  isFork: boolean;
  archived: boolean;
  pushedAt: string | null;
}

export interface GithubSearchResult {
  items: GithubSearchItem[];
  totalCount: number;
}

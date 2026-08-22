import { parseRepoResponse, parseSearchItem } from './github.parse';

// Fixture com o formato real de resposta de /repos/{owner}/{name} e
// /repositories/{id} — campos coletados verificados contra a API em
// 2026-08-17/18 (docs/COLETA-DE-DADOS.md).
const HONO_FIXTURE = {
  id: 438384984,
  full_name: 'honojs/hono',
  description: 'Web framework built on Web Standards',
  html_url: 'https://github.com/honojs/hono',
  homepage: 'https://hono.dev',
  language: 'TypeScript',
  stargazers_count: 31714,
  forks_count: 1225,
  open_issues_count: 365, // inclui PRs — ADR-0002
  subscribers_count: 234,
  archived: false,
  pushed_at: '2026-08-17T10:00:00Z',
  created_at: '2021-12-13T21:33:21Z',
};

describe('parseRepoResponse', () => {
  it('extrai owner/name de full_name', () => {
    const parsed = parseRepoResponse(HONO_FIXTURE);
    expect(parsed.owner).toBe('honojs');
    expect(parsed.name).toBe('hono');
    expect(parsed.githubId).toBe(438384984);
  });

  it('mapeia open_issues_count para openIssuesAndPrs sem renomear a semântica', () => {
    expect(parseRepoResponse(HONO_FIXTURE).openIssuesAndPrs).toBe(365);
  });

  it('mapeia subscribers_count para watchers', () => {
    expect(parseRepoResponse(HONO_FIXTURE).watchers).toBe(234);
  });

  it('trata homepage vazia ("") como null, não como string vazia', () => {
    const parsed = parseRepoResponse({ ...HONO_FIXTURE, homepage: '' });
    expect(parsed.homepage).toBeNull();
  });

  it('trata description null corretamente', () => {
    const parsed = parseRepoResponse({ ...HONO_FIXTURE, description: null });
    expect(parsed.description).toBeNull();
  });

  it('trata language null (alguns repos não têm linguagem detectada)', () => {
    const parsed = parseRepoResponse({ ...HONO_FIXTURE, language: null });
    expect(parsed.language).toBeNull();
  });

  it('reflete full_name atual mesmo que a URL consultada tenha sido outra (rename)', () => {
    // simula: consultamos por um nome antigo, a API já retorna o full_name novo
    const parsed = parseRepoResponse({ ...HONO_FIXTURE, full_name: 'novoowner/novonome' });
    expect(parsed.owner).toBe('novoowner');
    expect(parsed.name).toBe('novonome');
  });
});

describe('parseSearchItem', () => {
  const SEARCH_FIXTURE = {
    id: 999,
    name: 'small-project',
    owner: { login: 'someone' },
    description: 'A small growing project',
    html_url: 'https://github.com/someone/small-project',
    language: 'Rust',
    stargazers_count: 1500,
    fork: false,
    archived: false,
    pushed_at: '2026-08-01T00:00:00Z',
  };

  it('extrai owner de owner.login (formato do search, diferente do formato de repo direto)', () => {
    expect(parseSearchItem(SEARCH_FIXTURE).owner).toBe('someone');
  });

  it('marca isFork a partir do campo fork', () => {
    expect(parseSearchItem({ ...SEARCH_FIXTURE, fork: true }).isFork).toBe(true);
  });
});

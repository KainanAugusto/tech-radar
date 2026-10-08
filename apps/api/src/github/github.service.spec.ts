import { GithubService } from './github.service';
import { GithubRateLimitError } from './github.errors';

jest.mock('../config/env', () => ({ loadEnv: () => ({ GITHUB_TOKEN: 'test-token', GITHUB_REQUEST_TIMEOUT_MS: 15000, GITHUB_RATE_RESERVE: 100 }) }));

function makePrisma() {
  return { githubRepositoryCache: { findUnique: jest.fn().mockResolvedValue(null), update: jest.fn(), upsert: jest.fn() } };
}

describe('GitHub transport safety', () => {
  const originalFetch = global.fetch;
  afterEach(() => { global.fetch = originalFetch; });

  it('pauses on429 and does not issue later requests inside the cooldown', async () => {
    const service = new GithubService(makePrisma() as any);
    const fetchMock = jest.fn().mockResolvedValue(new Response('{}', { status: 429, headers: { 'retry-after': '120' } }));
    global.fetch = fetchMock;
    await expect(service.getRepositoryById(1)).rejects.toBeInstanceOf(GithubRateLimitError);
    await expect(service.getRepositoryById(2)).rejects.toBeInstanceOf(GithubRateLimitError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('sends conditional metadata requests and uses normalized persisted data on304', async () => {
    const prisma = makePrisma();
    const data = { githubId: 1, owner: 'example', name: 'repo', stars: 50 };
    prisma.githubRepositoryCache.findUnique.mockResolvedValue({ githubId: 1, etag: '"v1"', data });
    global.fetch = jest.fn().mockResolvedValue(new Response(null, { status: 304 }));
    const result = await new GithubService(prisma as any).getRepositoryById(1);
    expect(result).toEqual(data);
    expect(global.fetch).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ headers: expect.objectContaining({ 'If-None-Match': '"v1"' }), signal: expect.any(AbortSignal) }));
    expect(prisma.githubRepositoryCache.update).toHaveBeenCalledTimes(1);
  });

  it('serializes simultaneous callers so one token never sends concurrent requests', async () => {
    const prisma = makePrisma();
    prisma.githubRepositoryCache.findUnique.mockResolvedValue({ githubId: 1, etag: '"v1"', data: { githubId: 1 } });
    let active = 0;
    let maximum = 0;
    global.fetch = jest.fn(async () => {
      active++; maximum = Math.max(maximum, active);
      await new Promise(resolve => setTimeout(resolve, 10));
      active--;
      return new Response(null, { status: 304 });
    });
    const service = new GithubService(prisma as any);
    await Promise.all([service.getRepositoryById(1), service.getRepositoryById(2)]);
    expect(maximum).toBe(1);
  });

  it('respects the smaller Search quota without incorrectly applying the100-request core reserve', async () => {
    global.fetch = jest.fn().mockImplementation(() => Promise.resolve(new Response('{"items":[],"total_count":0}', { headers: { 'x-ratelimit-remaining': '28', 'x-ratelimit-limit': '30' } })));
    const service = new GithubService(makePrisma() as any);
    await service.searchRepositories('stars:200..1000');
    await service.searchRepositories('stars:200..1000', 2);
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  it('preserves dry-run by avoiding even metadata cache writes', async () => {
    const prisma = makePrisma();
    prisma.githubRepositoryCache.findUnique.mockResolvedValue({ githubId: 1, etag: '"v1"', data: { githubId: 1 } });
    global.fetch = jest.fn().mockResolvedValue(new Response(null, { status: 304 }));
    await new GithubService(prisma as any).getRepositoryById(1, false);
    expect(prisma.githubRepositoryCache.update).not.toHaveBeenCalled();
    expect(prisma.githubRepositoryCache.upsert).not.toHaveBeenCalled();
  });
});

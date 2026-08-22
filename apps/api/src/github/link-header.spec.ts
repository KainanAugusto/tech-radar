import { parseLastPageFromLinkHeader } from './link-header';

describe('parseLastPageFromLinkHeader', () => {
  it('extrai a última página do header real (honojs/hono, verificado)', () => {
    const header =
      '<https://api.github.com/repositories/438384984/contributors?per_page=1&anon=false&page=2>; rel="next", ' +
      '<https://api.github.com/repositories/438384984/contributors?per_page=1&anon=false&page=345>; rel="last"';
    expect(parseLastPageFromLinkHeader(header)).toBe(345);
  });

  it('retorna null quando o header é null (repo sem paginação — 0 ou 1 item)', () => {
    expect(parseLastPageFromLinkHeader(null)).toBeNull();
  });

  it('retorna null quando o header é string vazia', () => {
    expect(parseLastPageFromLinkHeader('')).toBeNull();
  });

  it('retorna null quando não há rel="last" (ex.: só rel="prev"/"first")', () => {
    const header = '<https://api.github.com/foo?page=1>; rel="prev", <https://api.github.com/foo?page=1>; rel="first"';
    expect(parseLastPageFromLinkHeader(header)).toBeNull();
  });

  it('ignora rel="last" sem query param page', () => {
    const header = '<https://api.github.com/foo>; rel="last"';
    expect(parseLastPageFromLinkHeader(header)).toBeNull();
  });

  it('funciona com um único link (sem vírgula)', () => {
    const header = '<https://api.github.com/foo?page=7>; rel="last"';
    expect(parseLastPageFromLinkHeader(header)).toBe(7);
  });
});

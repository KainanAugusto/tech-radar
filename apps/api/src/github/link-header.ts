/**
 * Extrai o número da última página do header `Link` (RFC 8288). É o truque
 * que conta contributors/commits em 1 request sem paginar tudo — ver
 * docs/COLETA-DE-DADOS.md § "o truque do header Link".
 *
 * Exemplo real (verificado em honojs/hono):
 *   <...&page=2>; rel="next", <...&page=345>; rel="last"  →  345
 */
export function parseLastPageFromLinkHeader(linkHeader: string | null): number | null {
  if (!linkHeader) return null;

  for (const part of linkHeader.split(',')) {
    const match = part.match(/<([^>]+)>;\s*rel="last"/);
    const rawUrl = match?.[1];
    if (!rawUrl) continue;

    const url = new URL(rawUrl.trim());
    const page = url.searchParams.get('page');
    if (!page) continue;

    const n = Number(page);
    if (Number.isFinite(n)) return n;
  }

  return null;
}

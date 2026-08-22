/**
 * Todo número na UI é mono + tabular-nums (DESIGN.md § 5) — estas funções só
 * formatam o valor textual; a classe `.font-data` fica a cargo de quem
 * renderiza.
 */

const compactFormatter = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

const integerFormatter = new Intl.NumberFormat('en-US');

/** `31700` -> `"31.7k"`. Abaixo de 1000, número inteiro sem separador. */
export function formatNumber(value: number): string {
  if (Math.abs(value) < 1000) return integerFormatter.format(value);
  return compactFormatter.format(value).toLowerCase();
}

/** `+912` / `-45` / `0`. Sinal sempre explícito, exceto em zero. */
export function formatDelta(value: number): string {
  if (value === 0) return '0';
  const sign = value > 0 ? '+' : '';
  return `${sign}${formatNumber(value)}`;
}

/**
 * `3.0412` -> `"+3.0%"`. Terciário na hierarquia (DESIGN.md § 1) — texto
 * pequeno, nunca a manchete. 2 casas por spec de REGRAS-DE-NEGOCIO.md § 9.
 */
export function formatPercent(value: number): string {
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(1)}%`;
}

const dateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

/** `'2026-08-21'` -> `"Aug 21, 2026"`. Datas de snapshot são sempre UTC. */
export function formatDate(isoDate: string): string {
  return dateFormatter.format(new Date(`${isoDate}T00:00:00Z`));
}

/**
 * `"2026-08-21T03:00:00Z"` -> `"3h ago"`. Para `stats.lastCollectAt` e a
 * faixa de instrumento no topo — nunca lançar sobre `null`, quem chama trata.
 */
export function formatRelativeTime(iso: string, now: Date): string {
  const diffMs = now.getTime() - new Date(iso).getTime();
  const diffMinutes = Math.round(diffMs / 60_000);
  if (diffMinutes < 1) return 'just now';
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.round(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.round(diffHours / 24);
  return `${diffDays}d ago`;
}

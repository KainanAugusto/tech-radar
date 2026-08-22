export interface BackoffOptions {
  baseDelayMs: number;
  maxDelayMs: number;
}

/**
 * "Full jitter" (AWS Architecture Blog): delay = random(0, min(max, base·2^(n-1))).
 * Espalha retentativas simultâneas em vez de todas acordarem no mesmo
 * instante e martelarem a API juntas de novo.
 */
export function computeBackoffDelay(attempt: number, opts: BackoffOptions): number {
  const cap = Math.min(opts.maxDelayMs, opts.baseDelayMs * 2 ** Math.max(0, attempt - 1));
  return Math.floor(Math.random() * cap);
}

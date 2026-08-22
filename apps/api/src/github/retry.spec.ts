import { computeBackoffDelay } from './retry';

describe('computeBackoffDelay', () => {
  const opts = { baseDelayMs: 500, maxDelayMs: 30_000 };

  it('nunca excede o teto configurado, mesmo em tentativas altas', () => {
    for (let attempt = 1; attempt <= 20; attempt++) {
      const delay = computeBackoffDelay(attempt, opts);
      expect(delay).toBeGreaterThanOrEqual(0);
      expect(delay).toBeLessThanOrEqual(opts.maxDelayMs);
    }
  });

  it('cresce exponencialmente antes de bater no teto', () => {
    // com jitter total o valor é aleatório em [0, cap] — testamos o cap,
    // não o delay exato, rodando várias amostras e olhando o máximo observado
    const samplesAttempt1 = Array.from({ length: 200 }, () => computeBackoffDelay(1, opts));
    const samplesAttempt4 = Array.from({ length: 200 }, () => computeBackoffDelay(4, opts));

    expect(Math.max(...samplesAttempt1)).toBeLessThanOrEqual(500);
    expect(Math.max(...samplesAttempt4)).toBeLessThanOrEqual(4000);
    // com 200 amostras, o maximo observado deve chegar perto do cap real
    expect(Math.max(...samplesAttempt4)).toBeGreaterThan(2000);
  });

  it('attempt=1 nunca excede baseDelayMs', () => {
    for (let i = 0; i < 50; i++) {
      expect(computeBackoffDelay(1, opts)).toBeLessThanOrEqual(opts.baseDelayMs);
    }
  });

  it('respeita maxDelayMs mesmo com attempt muito alto (satura o cap)', () => {
    const samples = Array.from({ length: 100 }, () => computeBackoffDelay(50, opts));
    expect(Math.max(...samples)).toBeLessThanOrEqual(opts.maxDelayMs);
    expect(Math.max(...samples)).toBeGreaterThan(opts.maxDelayMs * 0.5);
  });
});

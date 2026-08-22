import { getIsoWeekNumber, todayUtcDateOnly } from './dates';

describe('todayUtcDateOnly', () => {
  it('não tem componente de hora', () => {
    const result = todayUtcDateOnly();
    expect(result.getUTCHours()).toBe(0);
    expect(result.getUTCMinutes()).toBe(0);
    expect(result.getUTCSeconds()).toBe(0);
    expect(result.getUTCMilliseconds()).toBe(0);
  });

  it('reflete a data UTC real, não a data local do processo', () => {
    const now = new Date();
    const expected = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    expect(todayUtcDateOnly().getTime()).toBe(expected);
  });
});

describe('getIsoWeekNumber', () => {
  // Referência: `date -u -j -f "%Y-%m-%d" <data> "+%V"` (POSIX %V) em 2026-08-18.
  it.each([
    ['2026-01-01', 1],
    ['2026-01-05', 2],
    ['2026-08-17', 34],
    ['2026-12-31', 53],
    ['2025-12-29', 1], // virada de ano: 29/dez/2025 já é semana 01 de 2026
    ['2024-01-01', 1],
  ])('%s -> semana ISO %i', (dateStr, expected) => {
    expect(getIsoWeekNumber(new Date(`${dateStr}T00:00:00Z`))).toBe(expected);
  });
});

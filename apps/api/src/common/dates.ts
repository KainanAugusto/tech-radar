/**
 * Data UTC "sem hora", para o campo `@db.Date` do Snapshot. Ver docs/ARQUITETURA.md (TZ=UTC): nunca deriva de Date local — sempre dos getters UTC,
 * mesmo que TZ=UTC já esteja garantido no boot (env.ts). Barato de fazer
 * certo aqui, caro de descobrir errado num gap silencioso de meses depois.
 */
export function todayUtcDateOnly(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

/**
 * Número da semana ISO 8601 (algoritmo "quinta-feira mais próxima").
 * Verificado contra `date -u +%V` em 6 datas de referência, incluindo
 * viradas de ano (2025-12-29 → semana 01 de 2026). Usado só para variar a
 * query do discovery semanal entre rodadas (ADR-0006) — não precisa de
 * biblioteca de data para isto.
 */
export function getIsoWeekNumber(date: Date): number {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = (d.getUTCDay() + 6) % 7; // segunda=0 .. domingo=6
  d.setUTCDate(d.getUTCDate() - dayNum + 3); // quinta-feira da semana

  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const firstDayNum = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - firstDayNum + 3);

  return 1 + Math.round((d.getTime() - firstThursday.getTime()) / (7 * 24 * 3600 * 1000));
}

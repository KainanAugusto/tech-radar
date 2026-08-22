/**
 * Taxa amortecida: (depois - antes) / (antes + K). Resolve o problema de
 * projetos pequenos dominando o ranking por percentual puro, sem apagar o
 * mérito de crescer rápido. Ver REGRAS-DE-NEGOCIO § 1 — os 5 casos de
 * referência ali são os testes obrigatórios deste módulo.
 */
export function dampedRate(before: number, after: number, k: number): number {
  return (after - before) / (before + k);
}

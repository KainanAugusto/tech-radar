/**
 * Percentil de `value` dentro de `dataset` (0..100). Empates recebem o
 * mesmo percentil. `dataset.length <= 1` retorna 50 — nada para comparar
 * (REGRAS-DE-NEGOCIO § 2).
 *
 * CONTRATO: `value` deve ser um dos próprios elementos de `dataset` — é
 * assim que todo chamador deste módulo usa (o pool sempre inclui o repo
 * sendo ranqueado). O denominador `n-1` conta "os outros n-1", e só faz
 * sentido sob essa premissa; é o que reproduz exatamente 0/25/50/75/100
 * para o exemplo de 5 repos da doc. Ranquear um valor de fora da população
 * com este denominador estouraria 100%.
 *
 * Não arredondado aqui de propósito: o valor exato alimenta a média
 * ponderada do Growth Score. Arredondar só na exibição/persistência do
 * componente individual (ver growth-score.ts).
 */
export function percentileRank(value: number, dataset: number[]): number {
  if (dataset.length <= 1) return 50;

  const lowerCount = dataset.filter((v) => v < value).length;
  return (lowerCount / (dataset.length - 1)) * 100;
}

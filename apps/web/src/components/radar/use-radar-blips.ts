import type { RepositorySummary } from '@tech-radar/shared';

export interface RadarBlip {
  id: string;
  /** Radianos. */
  angle: number;
  /** 0..1, normalizado ao raio máximo da cena. */
  radius: number;
  /** 0..1 — dirige tamanho e brilho do blip. */
  intensity: number;
}

const MIN_RADIUS = 0.15;
const MAX_RADIUS = 0.95;

/** Dispersão visual determinística, sem significado próprio (DESIGN.md § 5). */
function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

/**
 * `growthScore` já É um percentil (blend ponderado de percentis, 0-100 —
 * REGRAS-DE-NEGOCIO.md § 4), então não recalculamos outro percentil em
 * cima dele. `fullName` substitui `repositoryId` como chave de hash: o id
 * interno não é exposto pelo DTO (`RepositorySummary`), e a função pede só
 * uma chave estável, não o id de verdade — `fullName` já é documentado como
 * "chave estável para a UI" em `packages/shared`.
 */
export function toRadarBlips(repos: RepositorySummary[]): RadarBlip[] {
  return repos
    .filter((r): r is RepositorySummary & { growthScore: number } => r.growthScore !== null)
    .map((r) => ({
      id: r.fullName,
      angle: ((hashString(r.fullName) % 360) * Math.PI) / 180,
      radius: MIN_RADIUS + ((100 - r.growthScore) / 100) * (MAX_RADIUS - MIN_RADIUS),
      intensity: r.growthScore / 100,
    }));
}

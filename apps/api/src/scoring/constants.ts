/**
 * Constantes normativas — vêm de docs/REGRAS-DE-NEGOCIO.md. Mudar qualquer
 * valor aqui exige atualizar a doc, os testes e /methodology no mesmo commit
 * (docs/CONVENTIONS.md).
 */

/** "Público inicial imaginário" — ver REGRAS-DE-NEGOCIO § 1. */
export const K_STARS = 500;
export const K_FORKS = 50;
export const K_CONTRIBUTORS = 10;

/** Pesos do Growth Score antes de renormalização (REGRAS-DE-NEGOCIO § 4). */
export const GROWTH_WEIGHTS = {
  stars: 0.5,
  forks: 0.2,
  activity: 0.2,
  contributors: 0.1,
} as const;

/** Elegibilidade de Hidden Gem (REGRAS-DE-NEGOCIO § 6). */
export const HIDDEN_GEM_MIN_STARS = 200;
export const HIDDEN_GEM_MAX_STARS = 8000;
export const HIDDEN_GEM_MIN_DAYS_TRACKED = 14;
export const HIDDEN_GEM_MAX_PUSHED_DAYS_AGO = 30;
export const HIDDEN_GEM_GROWTH_WEIGHT = 0.6;
export const HIDDEN_GEM_RARITY_WEIGHT = 0.4;

/** Gates de historyQuality (REGRAS-DE-NEGOCIO § 3). */
export const PARTIAL_MIN_DAYS = 7;
export const FULL_MIN_DAYS = 30;

/** Janela real > windowDays × isto → não confia na janela (REGRAS-DE-NEGOCIO § 3). */
export const WINDOW_TOLERANCE_FACTOR = 1.5;

export const MS_PER_DAY = 24 * 60 * 60 * 1000;

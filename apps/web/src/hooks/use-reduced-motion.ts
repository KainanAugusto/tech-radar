'use client';

import { useMediaQuery } from '@/hooks/use-media-query';

/**
 * Guarda obrigatória de DESIGN.md § 6: desliga toda animação ambiente
 * (sweep -> anéis estáticos) e reduz funcionais ao mínimo (sem count-up).
 */
export function usePrefersReducedMotion(): boolean {
  return useMediaQuery('(prefers-reduced-motion: reduce)');
}

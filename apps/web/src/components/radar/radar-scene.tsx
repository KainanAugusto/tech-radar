'use client';

import dynamic from 'next/dynamic';
import { useRef } from 'react';
import type { RepositorySummary } from '@tech-radar/shared';
import { RadarStaticFallback } from '@/components/radar/radar-static-fallback';
import { toRadarBlips } from '@/components/radar/use-radar-blips';
import { useInViewport } from '@/hooks/use-in-viewport';
import { useMediaQuery } from '@/hooks/use-media-query';
import { useMounted } from '@/hooks/use-mounted';
import { usePrefersReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/utils';

const RadarSceneCanvas = dynamic(() => import('@/components/radar/radar-scene-canvas'), {
  ssr: false,
});

interface RadarSceneProps {
  repos: RepositorySummary[];
  variant?: 'hero' | 'ambient';
  className?: string;
}

/**
 * Elemento de assinatura do produto (DESIGN.md § 5.4) — único lugar com
 * Three.js. O gate resolve SSR + reduced-motion + breakpoint com uma única
 * árvore: servidor e a primeira renderização do client caem SEMPRE no
 * fallback estático (`mounted === false` nos dois), então não existe
 * hydration mismatch a administrar.
 */
export function RadarScene({ repos, variant = 'hero', className }: RadarSceneProps) {
  const mounted = useMounted();
  const reducedMotion = usePrefersReducedMotion();
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const containerRef = useRef<HTMLDivElement>(null);
  const inViewport = useInViewport(containerRef);

  const blips = toRadarBlips(repos);
  const calibrating = blips.length === 0;
  const useCanvas = mounted && !reducedMotion && isDesktop;

  return (
    <div
      ref={containerRef}
      className={cn(
        // "Reduzida como motivo de fundo" (DESIGN.md § 5.4) — tamanho fixo
        // ancorado no topo, nunca esticado pra cobrir a altura inteira da
        // página (que é longa em /methodology; `inset-0` faria os anéis
        // ficarem enormes e efetivamente invisíveis).
        variant === 'ambient' &&
          'pointer-events-none absolute top-0 right-0 -z-10 h-[36rem] w-[36rem] max-w-full opacity-20',
        className,
      )}
    >
      {useCanvas ? (
        <RadarSceneCanvas blips={blips} calibrating={calibrating} variant={variant} paused={!inViewport} />
      ) : (
        <RadarStaticFallback blips={blips} calibrating={calibrating} variant={variant} />
      )}
    </div>
  );
}

'use client';

import { type RefObject, useEffect, useState } from 'react';

/**
 * Usado pela `RadarScene` para pausar o WebGL/GSAP quando a cena rola pra
 * fora da viewport (ex.: navegando para Trending) — DESIGN.md § 7.
 */
export function useInViewport<T extends Element>(ref: RefObject<T | null>): boolean {
  const [inViewport, setInViewport] = useState(true);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => setInViewport(entries[0]?.isIntersecting ?? true),
      { threshold: 0 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref]);

  return inViewport;
}

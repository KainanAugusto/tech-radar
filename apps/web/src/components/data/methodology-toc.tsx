'use client';

import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

const SECTIONS = [
  { id: 'why-not-percent', label: 'Why not raw percent' },
  { id: 'percentile-ranking', label: 'Percentile ranking' },
  { id: 'window-and-history', label: 'Window & history quality' },
  { id: 'growth-score', label: 'Growth Score' },
  { id: 'momentum', label: 'Momentum' },
  { id: 'hidden-gems', label: 'Hidden Gems' },
  { id: 'listing-rules', label: 'Listing rules' },
  { id: 'recomputation', label: 'Recomputation' },
] as const;

/**
 * Scroll-spy funcional, não decorativo: destaca a seção que você está lendo
 * de verdade (IntersectionObserver reage à posição real de leitura). Isto é
 * navegação, não o "fade-in genérico por scroll" que DESIGN.md § 6 rejeita
 * explicitamente — nenhuma seção anima ao entrar, só a TOC reflete onde você
 * está.
 */
export function MethodologyToc() {
  const [activeId, setActiveId] = useState<string>(SECTIONS[0].id);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((e) => e.isIntersecting);
        if (visible) setActiveId(visible.target.id);
      },
      { rootMargin: '-15% 0px -70% 0px' },
    );

    const elements = SECTIONS.map((s) => document.getElementById(s.id)).filter((el): el is HTMLElement => el !== null);
    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <nav className="sticky top-16 hidden w-48 shrink-0 flex-col gap-0.5 self-start lg:flex">
      {SECTIONS.map((s) => (
        <a
          key={s.id}
          href={`#${s.id}`}
          className={cn(
            'border-l-2 py-1 pl-3 text-xs transition-colors',
            activeId === s.id
              ? 'border-signal-amber text-foreground'
              : 'border-transparent text-muted-foreground hover:text-foreground',
          )}
        >
          {s.label}
        </a>
      ))}
    </nav>
  );
}

'use client';

import { CountUp } from '@/components/vendor/count-up';
import { usePrefersReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/utils';

interface StatCounterProps {
  value: number | null;
  label: string;
  className?: string;
}

/**
 * Tile de KPI do dashboard — `null` mostra travessão, nunca `0` (DESIGN.md
 * § 2: `null` significa "sem dado suficiente", não "zero"). Count-up via
 * React Bits (ADR-0009) só roda com motion habilitado; sob
 * `prefers-reduced-motion` o valor final aparece direto.
 */
export function StatCounter({ value, label, className }: StatCounterProps) {
  const reducedMotion = usePrefersReducedMotion();

  return (
    <div className={cn('border border-border bg-background/65 px-4 py-3', className)}>
      <div className="font-data text-2xl tabular-nums text-foreground">
        {value === null ? (
          '—'
        ) : reducedMotion ? (
          value
        ) : (
          <CountUp to={value} duration={0.6} separator="," />
        )}
      </div>
      <div className="mt-1 text-xs text-muted-foreground">{label}</div>
    </div>
  );
}

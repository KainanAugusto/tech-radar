'use client';

import { useLayoutEffect, useRef } from 'react';
import type { SnapshotPoint } from '@tech-radar/shared';
import { usePrefersReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/utils';

interface SparklineProps {
  points: SnapshotPoint[];
  width?: number;
  height?: number;
  className?: string;
}

const MS_PER_DAY = 86_400_000;

function toUtcDay(date: string): number {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  return Date.UTC(year, month - 1, day);
}

/** Quebra em segmentos onde há gap de snapshot — DESIGN.md § 4: nunca interpolar sobre um dia ausente. */
function splitByGap(points: SnapshotPoint[]): SnapshotPoint[][] {
  const segments: SnapshotPoint[][] = [];
  let current: SnapshotPoint[] = [];

  for (let i = 0; i < points.length; i++) {
    const point = points[i]!;
    if (current.length > 0) {
      const prevDay = toUtcDay(current[current.length - 1]!.date);
      const thisDay = toUtcDay(point.date);
      if (thisDay - prevDay > MS_PER_DAY) {
        segments.push(current);
        current = [];
      }
    }
    current.push(point);
  }
  if (current.length > 0) segments.push(current);
  return segments;
}

/** SVG inline (DESIGN.md § 4) — sem lib de gráfico, mesmo em escala de tabela. */
export function Sparkline({ points, width = 64, height = 20, className }: SparklineProps) {
  const pathRefs = useRef<Array<SVGPathElement | null>>([]);
  const reducedMotion = usePrefersReducedMotion();

  useLayoutEffect(() => {
    if (reducedMotion) return;
    pathRefs.current.forEach((path) => {
      if (!path) return;
      const length = path.getTotalLength();
      path.style.strokeDasharray = `${length}`;
      path.style.strokeDashoffset = `${length}`;
      path.getBoundingClientRect(); // força reflow antes de animar
      path.style.transition = 'stroke-dashoffset 0.5s ease-out';
      path.style.strokeDashoffset = '0';
    });
  }, [points, reducedMotion]);

  if (points.length === 0) {
    return (
      <span className={cn('font-data text-xs text-muted-foreground', className)} style={{ width, height }}>
        —
      </span>
    );
  }

  const allStars = points.map((p) => p.stars);
  const min = Math.min(...allStars);
  const max = Math.max(...allStars);
  const range = max - min || 1;

  if (points.length === 1) {
    return (
      <svg width={width} height={height} className={className} aria-hidden="true">
        <circle cx={width / 2} cy={height / 2} r={2} className="fill-signal-amber" />
      </svg>
    );
  }

  const segments = splitByGap(points);
  const totalDays = Math.max(1, (toUtcDay(points[points.length - 1]!.date) - toUtcDay(points[0]!.date)) / MS_PER_DAY);
  const firstDay = toUtcDay(points[0]!.date);

  const toXY = (point: SnapshotPoint) => {
    const x = (((toUtcDay(point.date) - firstDay) / MS_PER_DAY) / totalDays) * width;
    const y = height - ((point.stars - min) / range) * height;
    return [x, y] as const;
  };

  return (
    <svg width={width} height={height} className={className} aria-hidden="true">
      {segments.map((segment, i) => {
        const d = segment
          .map((point, j) => {
            const [x, y] = toXY(point);
            return `${j === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
          })
          .join(' ');
        return (
          <path
            key={i}
            ref={(el) => {
              pathRefs.current[i] = el;
            }}
            d={d}
            fill="none"
            className="stroke-signal-amber"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        );
      })}
    </svg>
  );
}

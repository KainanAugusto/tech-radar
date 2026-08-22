'use client';

import { motion } from 'motion/react';
import type { HistoryQuality, ScoreComponent } from '@tech-radar/shared';
import { usePrefersReducedMotion } from '@/hooks/use-reduced-motion';
import { partialScoreNote, scoreBuildingLabel, scoreBuildingLabelCompact } from '@/lib/copy';
import { cn } from '@/lib/utils';

interface ScoreBarProps {
  score: number | null;
  historyQuality: HistoryQuality;
  daysTracked: number;
  scoreComponents?: ScoreComponent[];
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Score é o valor PRIMÁRIO (DESIGN.md § 1) — ganha a animação mais visível
 * do produto (§ 6). `null` nunca renderiza uma barra vazia: comunicaria
 * "não cresce", que é falso (§ 2). Em vez disso, um track tracejado sem
 * nenhum preenchimento, com o texto de estado ao lado.
 */
export function ScoreBar({
  score,
  historyQuality,
  daysTracked,
  scoreComponents,
  size = 'sm',
  className,
}: ScoreBarProps) {
  const reducedMotion = usePrefersReducedMotion();
  const trackHeight = size === 'md' ? 'h-3' : 'h-1.5';
  const trackWidth = size === 'md' ? 'w-32' : 'w-16';

  if (score === null) {
    const nullTrackWidth = size === 'md' ? trackWidth : 'w-6';
    return (
      <div className={cn('flex items-center gap-1.5', className)} title={scoreBuildingLabel(daysTracked)}>
        <div className={cn('shrink-0 rounded-sm border border-dashed border-border', trackHeight, nullTrackWidth)} />
        <span className="font-data text-xs whitespace-nowrap text-muted-foreground">
          {size === 'sm' ? scoreBuildingLabelCompact(daysTracked) : scoreBuildingLabel(daysTracked)}
        </span>
      </div>
    );
  }

  const availableKeys = scoreComponents?.filter((c) => c.available).map((c) => c.key);
  const hasUnavailable = scoreComponents?.some((c) => !c.available) ?? false;

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <div className="flex items-center gap-2">
        <div className={cn('relative overflow-hidden rounded-sm bg-muted', trackHeight, trackWidth)}>
          <motion.div
            className="absolute inset-y-0 left-0 bg-signal-amber"
            initial={{ width: 0 }}
            animate={{ width: `${score}%` }}
            transition={{ duration: reducedMotion ? 0 : 0.4, ease: 'easeOut' }}
          />
        </div>
        <span className="font-data text-sm tabular-nums">{score}</span>
        {historyQuality === 'PARTIAL' && (
          <span className="font-data text-[10px] text-muted-foreground">7d</span>
        )}
      </div>
      {historyQuality === 'PARTIAL' && hasUnavailable && availableKeys && availableKeys.length > 0 && (
        <span className="text-xs text-muted-foreground">{partialScoreNote(availableKeys)}</span>
      )}
    </div>
  );
}

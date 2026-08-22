'use client';

import Link from 'next/link';
import { motion } from 'motion/react';
import type { RepositorySummary, SnapshotPoint } from '@tech-radar/shared';
import { ScoreBar } from '@/components/data/score-bar';
import { GrowthDelta } from '@/components/data/growth-delta';
import { Sparkline } from '@/components/data/sparkline';
import { formatDelta, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

interface RepoRowProps {
  repo: RepositorySummary;
  rank: number;
  window: 7 | 30;
  sparklinePoints?: SnapshotPoint[];
  showSparkline?: boolean;
}

/**
 * Composto mais reusado do produto (home, Trending, Explore) — colapso
 * responsivo em duas linhas (DESIGN.md § 8, opção "a"): abaixo de 768px,
 * language/stars/delta viram uma única linha de contexto muda (mesmo mock
 * ASCII do doc); acima, cada um vira sua própria coluna. `<li>` porque a
 * ordem numerada É a informação (§ 5), não decoração.
 */
export function RepoRow({ repo, rank, window: growthWindow, sparklinePoints, showSparkline = true }: RepoRowProps) {
  const deltaAbsolute = growthWindow === 30 ? repo.starsDelta30 : repo.starsDelta7;
  const deltaPercent = growthWindow === 30 ? repo.starsPct30 : undefined;

  const mobileSummary = [
    repo.language ?? '—',
    formatNumber(repo.stars),
    deltaAbsolute === null ? '—' : formatDelta(deltaAbsolute),
  ].join(' · ');

  return (
    <motion.li
      layout
      layoutId={repo.fullName}
      className={cn(
        'grid grid-cols-[2rem_1fr_auto] grid-rows-2 items-center gap-x-3 gap-y-0.5 border-b border-border px-3 py-2',
        'md:grid-cols-[2rem_1fr_5rem_5.5rem_5.5rem_8rem_5rem] md:grid-rows-1 md:py-1.5',
        repo.archived && 'opacity-60',
      )}
    >
      <span className="col-start-1 row-span-2 row-start-1 font-data text-xs text-muted-foreground md:row-span-1">
        {String(rank).padStart(2, '0')}
      </span>

      <div className="col-start-2 row-start-1 min-w-0">
        <Link href={`/repo/${repo.owner}/${repo.name}`} className="flex items-center gap-1.5 hover:underline">
          <span className="truncate text-sm text-foreground" title={repo.description ?? undefined}>
            {repo.name}
          </span>
          {repo.archived && <span className="shrink-0 text-xs text-muted-foreground">archived</span>}
        </Link>
      </div>

      {/* Mobile: language/stars/delta colapsam numa linha muda só (mock DESIGN.md § 8). */}
      <span className="col-span-2 col-start-2 row-start-2 truncate font-data text-xs text-muted-foreground md:hidden">
        {mobileSummary}
      </span>

      <ScoreBar
        score={repo.growthScore}
        historyQuality={repo.historyQuality}
        daysTracked={repo.daysTracked}
        size="sm"
        className="col-start-3 row-start-1 justify-self-end md:col-start-7 md:row-start-1 md:justify-self-auto"
      />

      {/* Desktop: language/stars/delta/sparkline viram colunas próprias. */}
      <span className="col-start-3 row-start-1 hidden min-w-0 truncate text-xs text-muted-foreground md:block">
        {repo.language ?? '—'}
      </span>

      <span className="col-start-4 row-start-1 hidden font-data text-sm tabular-nums md:block">
        {formatNumber(repo.stars)}
      </span>

      <GrowthDelta
        deltaAbsolute={deltaAbsolute}
        deltaPercent={deltaPercent}
        windowLabel={`${growthWindow}d`}
        className="col-start-5 row-start-1 hidden md:flex"
      />

      {showSparkline && sparklinePoints && (
        <Sparkline points={sparklinePoints} className="hidden md:col-start-6 md:block" />
      )}
    </motion.li>
  );
}

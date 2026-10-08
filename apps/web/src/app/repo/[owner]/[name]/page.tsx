import { isPortfolioDemo } from '@/lib/demo-mode';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CATEGORY_LABELS } from '@tech-radar/shared';
import { GrowthDelta } from '@/components/data/growth-delta';
import { HistoryBadge } from '@/components/data/history-badge';
import { HistoryChart } from '@/components/data/history-chart';
import { MomentumIndicator } from '@/components/data/momentum-indicator';
import { ScoreBar } from '@/components/data/score-bar';
import { ScoreComponentsBreakdown } from '@/components/data/score-components-breakdown';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { getRepository, getRepositoryHistory } from '@/lib/api';
import {
  approximateContributorsLabel,
  CONTRIBUTORS_TOOLTIP,
  growthScoreRelativeLabel,
  OPEN_ISSUES_LABEL,
} from '@/lib/copy';
import { formatNumber } from '@/lib/format';

interface RepoDetailPageProps {
  params: Promise<{ owner: string; name: string }>;
  searchParams: Promise<{ window?: string }>;
}

const HISTORY_WINDOWS = [30, 90, 365] as const;

export async function generateMetadata({ params }: Pick<RepoDetailPageProps, 'params'>) {
  const { owner, name } = await params;
  return { title: `${owner}/${name} · Tech Radar` };
}

export default async function RepoDetailPage({ params, searchParams }: RepoDetailPageProps) {
  const { owner, name } = await params;
  const { window: windowParam } = isPortfolioDemo ? { window: '365' } : await searchParams;
  const historyWindow = HISTORY_WINDOWS.includes(Number(windowParam) as (typeof HISTORY_WINDOWS)[number])
    ? (Number(windowParam) as (typeof HISTORY_WINDOWS)[number])
    : 30;

  const repo = await getRepository(owner, name);
  if (!repo) notFound();

  const history = await getRepositoryHistory(owner, name, historyWindow);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="radar-hero flex flex-wrap items-start justify-between gap-4 border border-border p-5 sm:p-7">
        <div className="min-w-0">
          <p className="font-data text-sm text-muted-foreground">{repo.owner}</p>
          <h1 className="break-words font-display text-3xl sm:text-4xl">{repo.name}</h1>
          {repo.description && <p className="mt-2 max-w-xl [overflow-wrap:anywhere] text-sm text-muted-foreground">{repo.description}</p>}
          {repo.categories.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {repo.categories.map((c) => (
                <span
                  key={c}
                  className="border border-border px-1.5 py-0.5 font-data text-[10px] text-muted-foreground"
                >
                  {CATEGORY_LABELS[c]}
                </span>
              ))}
            </div>
          )}
        </div>
        <a
          href={repo.url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 shrink-0 items-center border border-signal-amber px-4 text-sm text-signal-amber hover:bg-signal-amber/10"
        >
          View on GitHub →
        </a>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-4 border-y border-border py-4">
        <ScoreBar
          score={repo.growthScore}
          historyQuality={repo.historyQuality}
          daysTracked={repo.daysTracked}
          scoreComponents={repo.scoreComponents}
          size="md"
        />
        <HistoryBadge quality={repo.historyQuality} daysTracked={repo.daysTracked} />
        {repo.growthScore !== null && (
          <span className="text-xs text-muted-foreground">{growthScoreRelativeLabel(repo.growthScore)}</span>
        )}
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Stars" value={formatNumber(repo.stars)} />
        <Stat
          label="30d change"
          node={<GrowthDelta deltaAbsolute={repo.starsDelta30} deltaPercent={repo.starsPct30} windowLabel="30d" />}
        />
        <Stat label="Forks" value={repo.forks !== null ? formatNumber(repo.forks) : '—'} />
        <Stat
          label={OPEN_ISSUES_LABEL}
          value={repo.openIssuesAndPrs !== null ? formatNumber(repo.openIssuesAndPrs) : '—'}
        />
        <Stat
          label="Contributors"
          value={repo.contributors !== null ? approximateContributorsLabel(repo.contributors) : '—'}
          tooltip={repo.contributors !== null ? CONTRIBUTORS_TOOLTIP : undefined}
        />
        <Stat label="Commits (30d)" value={repo.commits30d !== null ? formatNumber(repo.commits30d) : '—'} />
        <Stat label="Watchers" value={repo.watchers !== null ? formatNumber(repo.watchers) : '—'} />
        <Stat label="Momentum" node={<MomentumIndicator momentumScore={repo.momentumScore} />} />
      </div>

      <div className="mt-10 min-w-0 border border-border bg-surface/40 p-4 sm:p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl">History</h2>
          <nav aria-label="History range" className="flex items-center gap-1 font-data text-xs">
            {isPortfolioDemo ? (
              <span>All captured history</span>
            ) : (
              <>
                {HISTORY_WINDOWS.map((w) => (
                  <Link
                    key={w}
                    href={`/repo/${owner}/${name}?window=${w}`}
                    className={
                      w === historyWindow
                        ? 'border-b border-signal-amber px-1.5 py-1 text-foreground'
                        : 'border-b border-transparent px-1.5 py-1 text-muted-foreground hover:text-foreground'
                    }
                  >
                    {w}d
                  </Link>
                ))}
              </>
            )}
          </nav>
        </div>
        <div className="mt-4">
          {history ? (
            <HistoryChart history={history} />
          ) : (
            <p className="text-sm text-muted-foreground">No history available.</p>
          )}
        </div>
      </div>

      <div className="mt-6 border border-border bg-surface/40 p-4 sm:p-6">
        <h2 className="font-display text-xl">Score breakdown</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Unavailable components don&apos;t zero out the score — remaining weights renormalize.
        </p>
        <div className="mt-4">
          <ScoreComponentsBreakdown components={repo.scoreComponents} />
        </div>
      </div>
    </div>
  );
}

interface StatProps {
  label: string;
  value?: string;
  node?: React.ReactNode;
  tooltip?: string;
}

function Stat({ label, value, node, tooltip }: StatProps) {
  const content = <div className="break-words font-data text-lg tabular-nums text-foreground">{node ?? value}</div>;

  return (
    <div className="min-w-0 border border-border bg-surface/40 p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      {tooltip ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <div className="cursor-default">{content}</div>
          </TooltipTrigger>
          <TooltipContent>{tooltip}</TooltipContent>
        </Tooltip>
      ) : (
        content
      )}
    </div>
  );
}

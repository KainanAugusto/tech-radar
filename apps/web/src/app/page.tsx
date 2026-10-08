import Link from 'next/link';
import { BlurText } from '@/components/vendor/blur-text';
import { StatCounter } from '@/components/data/stat-counter';
import { RepoTable } from '@/components/data/repo-table';
import { RepoCard } from '@/components/data/repo-card';
import { LanguageBar } from '@/components/data/language-bar';
import { EmptyState } from '@/components/data/empty-state';
import { RadarScene } from '@/components/radar/radar-scene';
import { getHiddenGems, getLanguages, getStats, getTrending } from '@/lib/api';

export default async function HomePage() {
  const [stats, trending, gems, languages] = await Promise.all([
    getStats(),
    getTrending(30, 30),
    getHiddenGems(6),
    getLanguages(),
  ]);

  const trendingTop5 = trending.slice(0, 5);
  const topLanguages = languages.slice(0, 6);
  const maxTrackedCount = Math.max(1, ...languages.map((l) => l.trackedCount));

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      {/* Hero — a cena de radar (DESIGN.md § 5.4) é o visual principal, não decoração de fundo. */}
      <section className="grid grid-cols-1 items-center gap-8 border-b border-border pb-10 md:grid-cols-[minmax(0,1fr)_20rem]">
        <div>
          <BlurText text="Signal, not noise." className="font-display text-4xl text-foreground sm:text-5xl" />
          <p className="mt-3 max-w-xl text-sm text-muted-foreground">
            Tech Radar tracks {stats.reposTracked} open-source repositories and ranks how fast each one is actually
            growing — relative to the tracked set, not in absolute stars.
          </p>
          <p className="mt-4 font-data text-xs text-muted-foreground">
            Latest snapshot:{' '}
            {stats.latestSnapshotAt ? new Date(stats.latestSnapshotAt).toISOString().slice(0, 10) : 'not collected yet'}{' '}
            · {stats.historySpanDays}d captured span
          </p>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-2">
            <StatCounter value={stats.reposTracked} label="Repos tracked" />
            <StatCounter value={stats.languagesTracked} label="Languages" />
            <StatCounter value={stats.collectionDays} label="Collection days" />
            <StatCounter value={stats.snapshotsTotal} label="Snapshots collected" />
          </div>
        </div>
        <RadarScene repos={trending} variant="hero" className="aspect-square w-full" />
      </section>

      <section className="border-b border-border py-10">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl">Trending</h2>
          <Link href="/trending" className="text-sm text-muted-foreground hover:text-foreground hover:underline">
            View all
          </Link>
        </div>
        <div className="mt-4">
          {trendingTop5.length === 0 ? (
            <EmptyState variant="trending-empty" />
          ) : (
            <RepoTable repos={trendingTop5} window={30} />
          )}
        </div>
      </section>

      <section className="border-b border-border py-10">
        <h2 className="font-display text-2xl">Hidden gems</h2>
        <div className="mt-4">
          {gems.length === 0 ? (
            <EmptyState variant="gems-empty" />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {gems.map((repo) => (
                <RepoCard key={repo.fullName} repo={repo} />
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="py-10">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl">Languages</h2>
          <Link href="/languages" className="text-sm text-muted-foreground hover:text-foreground hover:underline">
            View all
          </Link>
        </div>
        <div className="mt-4">
          {topLanguages.map((stat) => (
            <LanguageBar key={stat.language} stat={stat} maxTrackedCount={maxTrackedCount} />
          ))}
        </div>
      </section>
    </div>
  );
}

import { Suspense } from 'react';
import { isPortfolioDemo } from '@/lib/demo-mode';
import SnapshotPage from './snapshot-client';
import { EmptyState } from '@/components/data/empty-state';
import { RepoTable } from '@/components/data/repo-table';
import { WindowToggle } from '@/components/data/window-toggle';
import { getTrending } from '@/lib/api';

export const metadata = {
  title: 'Trending · Tech Radar',
};

interface TrendingPageProps {
  searchParams: Promise<{ window?: string }>;
}

export default async function TrendingPage({ searchParams }: TrendingPageProps) {
  if (isPortfolioDemo)
    return (
      <Suspense fallback={<p className="p-8">Loading captured data…</p>}>
        <SnapshotPage />
      </Suspense>
    );
  const params = await searchParams;
  const window = params.window === '7' ? 7 : 30;
  const repos = await getTrending(window, 20);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl">Trending</h1>
        <WindowToggle value={window} />
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Ranked by growth score within the tracked set — {window}-day window.
      </p>
      <div className="mt-6">
        {repos.length === 0 ? <EmptyState variant="trending-empty" /> : <RepoTable repos={repos} window={window} />}
      </div>
    </div>
  );
}

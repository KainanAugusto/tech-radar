'use client';
import { demoBasePath } from '@/lib/demo-mode';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import type { RepositorySummary } from '@tech-radar/shared';
import { SnapshotRepoTable } from '@/components/data/snapshot-repo-table';
import { WindowToggle } from '@/components/data/window-toggle';
import { EmptyState } from '@/components/data/empty-state';
export default function Trending() {
  const params = useSearchParams();
  const window = params.get('window') === '7' ? 7 : 30;
  const [data, setData] = useState<Record<string, RepositorySummary[]>>({});
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    void fetch(demoBasePath + '/demo-trending.json')
      .then((r) => {
        if (!r.ok) throw new Error('Snapshot unavailable');
        return r.json();
      })
      .then((rows: Record<string, RepositorySummary[]>) => {
        if (active) {
          setData(rows);
          setLoaded(true);
        }
      })
      .catch(() => {
        if (active) {
          setError(true);
          setLoaded(true);
        }
      });
    return () => {
      active = false;
    };
  }, []);
  const repos = (data[window] ?? []).slice(0, 20);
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
        {error ? <p role="alert">Captured rankings could not be loaded. Reload to retry.</p>
          : !loaded ? <p>Loading captured rankings…</p>
          : repos.length ? <SnapshotRepoTable repos={repos} window={window} /> : <EmptyState variant="trending-empty" />}
      </div>
    </div>
  );
}

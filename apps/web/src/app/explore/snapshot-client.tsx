'use client';
import { demoBasePath } from '@/lib/demo-mode';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import type { RepositoryDetail } from '@tech-radar/shared';
import { ExploreFilters } from '@/components/data/explore-filters';
import { SnapshotRepoTable } from '@/components/data/snapshot-repo-table';
import { EmptyState } from '@/components/data/empty-state';
export default function Explore() {
  const params = useSearchParams();
  const [all, setAll] = useState<RepositoryDetail[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    void fetch(demoBasePath + '/demo-repositories.json')
      .then((r) => {
        if (!r.ok) throw new Error('Snapshot unavailable');
        return r.json();
      })
      .then((rows: RepositoryDetail[]) => {
        if (active) {
          setAll(rows);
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
  const search = params.get('search') ?? '',
    language = params.get('language') ?? '',
    category = params.get('category') ?? '',
    minStars = params.get('minStars') ?? '';
  const current = Math.max(1, Number(params.get('page')) || 1);
  let filtered = all.filter(
    (r) =>
      (!search || [r.fullName, r.description ?? ''].join(' ').toLowerCase().includes(search.toLowerCase())) &&
      (!language || r.language === language) &&
      (!category || r.categories.includes(category as never)) &&
      (!minStars || r.stars >= Number(minStars)),
  );
  const sort = params.get('sort') ?? 'growth';
  filtered = filtered.sort((a, b) =>
    sort === 'name'
      ? a.name.localeCompare(b.name)
      : sort === 'stars'
        ? b.stars - a.stars
        : sort === 'momentum'
          ? (b.momentumScore ?? -Infinity) - (a.momentumScore ?? -Infinity)
          : sort === 'starsDelta'
            ? (b.starsDelta30 ?? -Infinity) - (a.starsDelta30 ?? -Infinity)
            : (b.growthScore ?? -1) - (a.growthScore ?? -1),
  );
  const pages = Math.max(1, Math.ceil(filtered.length / 25)),
    page = Math.min(current, pages);
  const items = filtered.slice((page - 1) * 25, page * 25);
  function href(p: number) {
    const q = new URLSearchParams(params.toString());
    q.set('page', String(p));
    return '/explore?' + q.toString();
  }
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="font-display text-3xl">Explore</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {loaded ? filtered.length : '…'} tracked repositories match these filters.
      </p>
      <div className="mt-4">
        <ExploreFilters
          languages={[...new Set(all.map((r) => r.language).filter((l): l is string => !!l))].sort()}
          search={search}
          language={language}
          category={category}
          minStars={minStars}
          sort={sort}
        />
      </div>
      <div className="mt-6">
        {error ? (
          <p role="alert">Captured data could not be loaded. Reload this page to retry.</p>
        ) : items.length ? (
          <SnapshotRepoTable repos={items} window={30} rankOffset={(page - 1) * 25} />
        ) : loaded ? (
          <EmptyState variant="search-no-results" />
        ) : (
          <p>Loading captured data…</p>
        )}
      </div>
      {pages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
          {page > 1 ? <Link href={href(page - 1)}>← Previous</Link> : <span />}
          <span>
            Page {page} of {pages}
          </span>
          {page < pages ? <Link href={href(page + 1)}>Next →</Link> : <span />}
        </div>
      )}
    </div>
  );
}

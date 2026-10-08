import { Suspense } from 'react';
import { isPortfolioDemo } from '@/lib/demo-mode';
import SnapshotPage from './snapshot-client';
import Link from 'next/link';
import { EmptyState } from '@/components/data/empty-state';
import { ExploreFilters } from '@/components/data/explore-filters';
import { RepoTable } from '@/components/data/repo-table';
import { getLanguages, listRepositories } from '@/lib/api';

export const metadata = {
  title: 'Explore · Tech Radar',
};

interface ExplorePageProps {
  searchParams: Promise<{
    search?: string;
    language?: string;
    category?: string;
    minStars?: string;
    sort?: string;
    page?: string;
  }>;
}

const PER_PAGE = 25;

export default async function ExplorePage({ searchParams }: ExplorePageProps) {
  if (isPortfolioDemo)
    return (
      <Suspense fallback={<p className="p-8">Loading captured data…</p>}>
        <SnapshotPage />
      </Suspense>
    );
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);

  const [{ items, total, totalPages }, languageStats] = await Promise.all([
    listRepositories({
      search: params.search,
      language: params.language,
      category: params.category,
      minStars: params.minStars ? Number(params.minStars) : undefined,
      sort: params.sort,
      page,
      perPage: PER_PAGE,
    }),
    getLanguages(),
  ]);

  function pageHref(targetPage: number) {
    const qp = new URLSearchParams();
    if (params.search) qp.set('search', params.search);
    if (params.language) qp.set('language', params.language);
    if (params.category) qp.set('category', params.category);
    if (params.minStars) qp.set('minStars', params.minStars);
    if (params.sort) qp.set('sort', params.sort);
    qp.set('page', String(targetPage));
    return `/explore?${qp.toString()}`;
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="font-display text-3xl">Explore</h1>
      <p className="mt-1 text-sm text-muted-foreground">{total} tracked repositories match these filters.</p>

      <div className="mt-4">
        <ExploreFilters
          languages={languageStats.map((l) => l.language)}
          search={params.search ?? ''}
          language={params.language ?? ''}
          category={params.category ?? ''}
          minStars={params.minStars ?? ''}
          sort={params.sort ?? 'growth'}
        />
      </div>

      <div className="mt-6">
        {items.length === 0 ? (
          <EmptyState variant="search-no-results" />
        ) : (
          <RepoTable repos={items} window={30} showSparkline={false} rankOffset={(page - 1) * PER_PAGE} />
        )}
      </div>

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
          {page > 1 ? (
            <Link href={pageHref(page - 1)} className="hover:text-foreground hover:underline">
              ← Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="font-data">
            Page {page} of {totalPages}
          </span>
          {page < totalPages ? (
            <Link href={pageHref(page + 1)} className="hover:text-foreground hover:underline">
              Next →
            </Link>
          ) : (
            <span />
          )}
        </div>
      )}
    </div>
  );
}

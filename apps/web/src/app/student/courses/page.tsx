'use client';

import type { CatalogCourse, Paginated } from '@lms/shared';
import { Search, SearchX, X } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Alert, CardGridSkeleton, EmptyState, PageHeader, Pagination } from '@/components/ui';
import { CatalogCard } from '@/features/courses/components/CatalogCard';
import { enrollApi } from '@/lib/api';
import { apiErrors } from '@/lib/forms';

const PAGE_SIZE = 12;

export default function Page() {
  return (
    <Suspense>
      <Browse />
    </Suspense>
  );
}

function Browse() {
  const urlQuery = useSearchParams().get('q') ?? '';
  const [search, setSearch] = useState(urlQuery);
  // The top-bar search navigates here with ?q=.
  useEffect(() => setSearch(urlQuery), [urlQuery]);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paginated<CatalogCourse> | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    enrollApi
      .catalog({ search: query || undefined, page, pageSize: PAGE_SIZE })
      .then((d) => !cancelled && setData(d))
      .catch((err) => !cancelled && setError(apiErrors(err).message));
    return () => {
      cancelled = true;
    };
  }, [query, page]);

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <>
      <PageHeader
        title="Browse subjects"
        description="Find a class, watch the free preview, and enroll when you’re ready."
      />

      {/* Search toolbar */}
      <div className="mb-6 flex flex-col gap-3 rounded-2xl bg-slate-100 p-3 sm:flex-row sm:items-center sm:justify-between">
        <label className="relative block w-full sm:max-w-md">
          <span className="sr-only">Search subjects</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by subject, grade, title or teacher"
            className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-9 text-[15px] shadow-xs outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10 [&::-webkit-search-cancel-button]:hidden"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </label>
        {data && (
          <p className="px-1 text-sm text-slate-500">
            {data.total.toLocaleString()} course{data.total === 1 ? '' : 's'}
            {query && (
              <>
                {' '}
                for <span className="font-medium text-slate-900">“{query}”</span>
              </>
            )}
          </p>
        )}
      </div>

      <div className="space-y-6">
        <Alert>{error}</Alert>
        {!data && !error && <CardGridSkeleton />}
        {data && data.items.length === 0 && (
          <EmptyState
            icon={SearchX}
            title={query ? 'No subjects match your search' : 'No subjects yet'}
            description={query ? 'Try a different subject, grade or teacher name.' : 'New subjects will appear here once teachers publish them.'}
          />
        )}
        {data && data.items.length > 0 && (
          <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {data.items.map((c) => (
              <li key={c.id}>
                <CatalogCard course={c} href={`/student/courses/${c.id}`} />
              </li>
            ))}
          </ul>
        )}
        {data && <Pagination page={page} pages={pages} onChange={setPage} total={data.total} noun="subjects" />}
      </div>
    </>
  );
}

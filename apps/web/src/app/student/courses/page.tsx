'use client';

import { LEVEL_LABEL, LEVELS, STREAM_LABEL, STREAMS, type CatalogCourse, type CatalogSort, type Level, type Paginated, type Stream } from '@lms/shared';
import { Search, SearchX, X } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Dropdown } from '@/components/Dropdown';
import { Alert, buttonClass, CardGridSkeleton, EmptyState, PageHeader, Pagination, Segmented } from '@/components/ui';
import { CatalogCard } from '@/features/courses/components/CatalogCard';
import { enrollApi } from '@/lib/api';
import { apiErrors } from '@/lib/forms';

const PAGE_SIZE = 12;

const SORTS: { value: CatalogSort; label: string }[] = [
  { value: 'popular', label: 'Most popular' },
  { value: 'newest', label: 'Newest' },
  { value: 'price_low', label: 'Price: low to high' },
  { value: 'price_high', label: 'Price: high to low' },
  { value: 'title', label: 'Name (A–Z)' },
];

/** "AL:COMMERCE", "OL", "G7" or "" (everything). */
const LEVEL_OPTIONS = [
  { value: '', label: 'All grades & streams' },
  ...STREAMS.map((s) => ({ value: `AL:${s}`, label: `A/L ${STREAM_LABEL[s]}` })),
  { value: 'AL', label: 'A/L (all streams)' },
  { value: 'OL', label: LEVEL_LABEL.OL },
  ...LEVELS.filter((l) => l !== 'OL' && l !== 'AL').map((l) => ({ value: l, label: LEVEL_LABEL[l] })),
];

/** A dropdown key from URL params, or '' when they don't name a known grade or stream. */
function levelKeyFrom(level: string | null, stream: string | null): string {
  if (!level || !(LEVELS as readonly string[]).includes(level)) return '';
  if (level === 'AL' && stream && (STREAMS as readonly string[]).includes(stream)) return `AL:${stream}`;
  return level;
}

function splitLevel(v: string): { level?: Level; stream?: Stream } {
  if (!v) return {};
  const [level, stream] = v.split(':') as [Level, Stream | undefined];
  return { level, stream };
}

export default function Page() {
  return (
    <Suspense>
      <Browse />
    </Suspense>
  );
}

function Browse() {
  const params = useSearchParams();
  const urlQuery = params.get('q') ?? '';
  // Links like the home page's "Browse A/L Bio Science" arrive with ?level=AL&stream=BIO_SCIENCE.
  const urlLevel = levelKeyFrom(params.get('level'), params.get('stream'));
  const [search, setSearch] = useState(urlQuery);
  // The top-bar search navigates here with ?q=.
  useEffect(() => setSearch(urlQuery), [urlQuery]);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  // Subjects for the student's grade, stream and medium first; "All subjects" shows everything.
  const [scope, setScope] = useState<'mine' | 'all'>(urlLevel ? 'all' : 'mine');
  const [levelKey, setLevelKey] = useState(urlLevel);
  useEffect(() => {
    if (!urlLevel) return;
    setLevelKey(urlLevel);
    setScope('all');
    setPage(1);
  }, [urlLevel]);
  const [sort, setSort] = useState<CatalogSort>('popular');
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
      .catalog({ search: query || undefined, forMe: scope === 'mine', ...splitLevel(levelKey), sort, page, pageSize: PAGE_SIZE })
      .then((d) => !cancelled && setData(d))
      .catch((err) => !cancelled && setError(apiErrors(err).message));
    return () => {
      cancelled = true;
    };
  }, [query, page, scope, levelKey, sort]);

  // "For my grade" also matches the student's medium. When it finds nothing, count the matches in
  // every grade and medium, so the student can switch instead of hitting a dead end.
  const [elsewhere, setElsewhere] = useState(0);
  useEffect(() => {
    setElsewhere(0);
    if (scope !== 'mine' || !data || data.total > 0) return;
    let cancelled = false;
    enrollApi
      .catalog({ search: query || undefined, forMe: false, ...splitLevel(levelKey), sort, page: 1, pageSize: 1 })
      .then((d) => !cancelled && setElsewhere(d.total))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [data, scope, query, levelKey, sort]);

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <>
      <PageHeader
        title="Browse subjects"
        description="Find a class, watch the free preview, and enroll when you’re ready."
      />

      {/* Search toolbar */}
      <div className="relative z-20 mb-6 flex flex-col gap-3 rounded-2xl bg-slate-100 p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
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
        <Segmented
          label="Which subjects"
          value={scope}
          onChange={(v) => {
            setScope(v);
            setPage(1);
          }}
          options={[
            { value: 'mine', label: 'For my grade' },
            { value: 'all', label: 'All subjects' },
          ]}
          className="shrink-0"
        />
        <div className="flex flex-col gap-2 sm:flex-row">
          <Dropdown
            label="Grade or stream"
            hideLabel
            className="sm:w-56"
            value={levelKey}
            onChange={(v) => {
              setLevelKey(v);
              // Picking a stream means "show me that stream", not only the ones for my grade.
              if (v) setScope('all');
              setPage(1);
            }}
            options={LEVEL_OPTIONS}
          />
          <Dropdown
            label="Sort by"
            hideLabel
            className="sm:w-48"
            value={sort}
            onChange={(v) => {
              setSort(v);
              setPage(1);
            }}
            options={SORTS}
          />
        </div>
        {data && (
          <p className="px-1 text-sm text-slate-500">
            {data.total.toLocaleString()} subject{data.total === 1 ? '' : 's'}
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
            title={query ? 'No subjects match your search' : scope === 'mine' ? 'No subjects for your grade yet' : 'No subjects yet'}
            description={
              query
                ? 'Try a different subject, grade or teacher name.'
                : scope === 'mine'
                  ? 'Subjects for your grade and medium will appear here. Switch to “All subjects” to see everything, or check your grade in your profile.'
                  : 'New subjects will appear here once teachers publish them.'
            }
            action={
              elsewhere > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setScope('all');
                    setPage(1);
                  }}
                  className={buttonClass('primary', 'md')}
                >
                  Show {elsewhere} {elsewhere === 1 ? 'match' : 'matches'} in other grades and mediums
                </button>
              )
            }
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

'use client';

import { formatLkr, MEDIUM_LABEL, type CourseSummary, type Paginated } from '@lms/shared';
import { FolderPlus, Layers, PlayCircle, SearchX, Users } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import {
  Alert,
  Avatar,
  Badge,
  buttonClass,
  CardGridSkeleton,
  EmptyState,
  Pagination,
  SearchInput,
  Segmented,
  Toolbar,
} from '@/components/ui';
import { CourseCover } from '@/features/courses/components/CourseCover';
import { coursesApi } from '@/lib/api';
import { apiErrors } from '@/lib/forms';

const PAGE_SIZE = 12;

/** Teacher: their own courses. Admin: every course, with the teacher's name. */
export function CourseList(props: { basePath: string; showTeacher?: boolean }) {
  return (
    <Suspense>
      <CourseListInner {...props} />
    </Suspense>
  );
}

function CourseListInner({ basePath, showTeacher }: { basePath: string; showTeacher?: boolean }) {
  const urlQuery = useSearchParams().get('q') ?? '';
  const [status, setStatus] = useState<'' | 'draft' | 'published'>('');
  const [search, setSearch] = useState(urlQuery);
  // The top-bar search navigates here with ?q=.
  useEffect(() => setSearch(urlQuery), [urlQuery]);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paginated<CourseSummary> | null>(null);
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
    setError('');
    coursesApi
      .list({ status: status || undefined, search: query || undefined, page, pageSize: PAGE_SIZE })
      .then((d) => !cancelled && setData(d))
      .catch((err) => !cancelled && setError(apiErrors(err).message));
    return () => {
      cancelled = true;
    };
  }, [status, query, page]);

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const filtered = !!(status || query);

  return (
    <div>
      <Toolbar>
        <SearchInput
          label="Search subjects"
          value={search}
          onChange={setSearch}
          placeholder={showTeacher ? 'Title, subject, grade or teacher' : 'Title, subject or grade'}
        />
        <Segmented
          label="Status"
          value={status}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
          options={[
            { value: '', label: 'All' },
            { value: 'published', label: 'Published' },
            { value: 'draft', label: 'Drafts' },
          ]}
        />
      </Toolbar>

      <div className="space-y-6">
        <Alert>{error}</Alert>

        {!data && !error && <CardGridSkeleton />}

        {data && data.items.length === 0 &&
          (filtered ? (
            <EmptyState icon={SearchX} title="No subjects match" description="Try a different search or status filter." />
          ) : (
            <EmptyState
              icon={FolderPlus}
              title={showTeacher ? 'No subjects yet' : 'You haven’t created a subject yet'}
              description={
                showTeacher
                  ? 'Subjects appear here once teachers create them.'
                  : 'Create a subject, add units and lessons, then publish it for students.'
              }
              action={
                !showTeacher && (
                  <Link href={`${basePath}/new`} className={buttonClass('primary')}>
                    Create your first subject
                  </Link>
                )
              }
            />
          ))}

        {data && data.items.length > 0 && (
          <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {data.items.map((c) => (
              <li key={c.id}>
                <Link
                  href={`${basePath}/${c.id}`}
                  className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-raised focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/20"
                >
                  <div className="relative">
                    <CourseCover id={c.id} title={c.title} subject={c.subject} grade={c.grade} className="aspect-[16/8]" />
                    <div className="absolute right-3 top-3">
                      {c.isPublished ? (
                        <Badge tone="green" dot>
                          Published
                        </Badge>
                      ) : (
                        <Badge tone="amber" dot>
                          Draft
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <p className="mb-1.5 truncate text-xs font-medium uppercase tracking-[0.06em] text-slate-500">
                      {[c.grade, c.subject, c.medium && MEDIUM_LABEL[c.medium]].filter(Boolean).join(' · ') || 'Subject'}
                    </p>
                    <h3 className="line-clamp-2 font-semibold leading-snug text-slate-900 transition group-hover:text-brand-700">
                      {c.title}
                    </h3>
                    {showTeacher && (
                      <div className="mt-3 flex items-center gap-2">
                        <Avatar name={c.teacher.name} size="sm" />
                        <span className="truncate text-sm text-slate-600">{c.teacher.name}</span>
                      </div>
                    )}
                    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <Layers className="h-4 w-4 text-slate-400" aria-hidden />
                        {c.unitCount} unit{c.unitCount === 1 ? '' : 's'}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <PlayCircle className="h-4 w-4 text-slate-400" aria-hidden />
                        {c.lessonCount} lesson{c.lessonCount === 1 ? '' : 's'}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="h-4 w-4 text-sky-500" aria-hidden />
                        {c.enrolledCount} student{c.enrolledCount === 1 ? '' : 's'}
                      </span>
                    </div>
                    <div className="mt-auto pt-5">
                      <div className="flex items-center justify-between border-t border-slate-200/70 pt-4">
                        <span className="text-[15px] font-semibold tabular-nums">
                          {c.priceCents === 0 ? 'Free' : `All units ${formatLkr(c.priceCents)}`}
                        </span>
                        <span className="text-sm font-medium text-brand-600">Manage →</span>
                      </div>
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}

        {data && <Pagination page={page} pages={pages} onChange={setPage} total={data.total} noun="subjects" />}
      </div>
    </div>
  );
}

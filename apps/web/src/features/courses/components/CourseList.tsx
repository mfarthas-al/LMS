'use client';

import { formatLkr, MEDIUM_LABEL, type CourseSummary, type Paginated } from '@lms/shared';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Alert, Badge, Button, Field, Select } from '@/components/ui';
import { coursesApi } from '@/lib/api';
import { apiErrors } from '@/lib/forms';

const PAGE_SIZE = 12;

/** Teacher: their own courses. Admin: every course, with the teacher's name. */
export function CourseList({ basePath, showTeacher }: { basePath: string; showTeacher?: boolean }) {
  const [status, setStatus] = useState<'' | 'draft' | 'published'>('');
  const [search, setSearch] = useState('');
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
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <Field
          label="Search"
          placeholder={showTeacher ? 'Title, subject, grade or teacher' : 'Title, subject or grade'}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="sm:w-72"
        />
        <Select
          label="Status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as typeof status);
            setPage(1);
          }}
          className="sm:w-40"
        >
          <option value="">All</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
        </Select>
      </div>

      <Alert>{error}</Alert>

      {!data && !error && <p className="py-10 text-center text-sm text-slate-500">Loading…</p>}

      {data && data.items.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-sm text-slate-600">
            {filtered ? 'No courses match.' : showTeacher ? 'No courses yet.' : 'You haven’t created a course yet.'}
          </p>
          {!filtered && !showTeacher && (
            <Link
              href={`${basePath}/new`}
              className="mt-4 inline-block rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Create your first course
            </Link>
          )}
        </div>
      )}

      {data && data.items.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.items.map((c) => (
            <li key={c.id}>
              <Link
                href={`${basePath}/${c.id}`}
                className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-indigo-300 hover:shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="line-clamp-2 font-semibold text-slate-900">{c.title}</h3>
                  {c.isPublished ? <Badge tone="green">Published</Badge> : <Badge tone="amber">Draft</Badge>}
                </div>
                <p className="mt-1 text-sm text-slate-500">
                  {[c.grade, c.subject, c.medium && MEDIUM_LABEL[c.medium]].filter(Boolean).join(' · ') || '—'}
                </p>
                {showTeacher && <p className="mt-1 text-sm text-slate-500">by {c.teacher.name}</p>}
                <div className="mt-auto flex items-center justify-between pt-4 text-sm">
                  <span className="text-slate-500">
                    {c.unitCount} unit{c.unitCount === 1 ? '' : 's'} · {c.lessonCount} lesson
                    {c.lessonCount === 1 ? '' : 's'}
                  </span>
                  <span className="font-semibold text-slate-900">{formatLkr(c.priceCents)}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {data && data.total > data.pageSize && (
        <div className="flex items-center justify-between pt-2 text-sm">
          <span className="text-slate-500">
            Page {page} of {pages} · {data.total} courses
          </span>
          <div className="flex gap-2">
            <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Previous
            </Button>
            <Button variant="secondary" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

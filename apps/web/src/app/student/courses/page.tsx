'use client';

import type { CatalogCourse, Paginated } from '@lms/shared';
import { useEffect, useState } from 'react';
import { Alert, Button, Field } from '@/components/ui';
import { CatalogCard } from '@/features/courses/components/CatalogCard';
import { enrollApi } from '@/lib/api';
import { apiErrors } from '@/lib/forms';

const PAGE_SIZE = 12;

export default function Page() {
  const [search, setSearch] = useState('');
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
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Browse courses</h1>
        <p className="mt-1 text-sm text-slate-600">Find a class, watch the free preview, and enroll.</p>
      </div>
      <Field
        label="Search"
        placeholder="Subject, grade, title or teacher"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="sm:max-w-sm"
      />
      <Alert>{error}</Alert>
      {!data && !error && <p className="py-10 text-center text-sm text-slate-500">Loading…</p>}
      {data && data.items.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-600">
          {query ? 'No courses match your search.' : 'No courses are available yet.'}
        </div>
      )}
      {data && data.items.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.items.map((c) => (
            <li key={c.id}>
              <CatalogCard course={c} href={`/student/courses/${c.id}`} />
            </li>
          ))}
        </ul>
      )}
      {data && data.total > data.pageSize && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-slate-500">
            Page {page} of {pages}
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

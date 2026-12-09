'use client';

import {
  ACTIVITY_CATEGORIES,
  ACTIVITY_CATEGORY_LABEL,
  type ActivityCategory,
  type ActivityEntry,
  type Paginated,
  type Role,
} from '@lms/shared';
import { useEffect, useState } from 'react';
import { Alert, PageHeader, Pagination, SearchInput, Segmented, Select, Skeleton, Toolbar } from '@/components/ui';
import { ActivityFeed } from '@/features/admin/components/ActivityFeed';
import { communityApi } from '@/lib/api';
import { apiErrors } from '@/lib/forms';

const PAGE_SIZE = 25;

export default function Page() {
  const [category, setCategory] = useState<ActivityCategory | ''>('content');
  const [role, setRole] = useState<Role | ''>('');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paginated<ActivityEntry> | null>(null);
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
    setData(null);
    setError('');
    communityApi
      .activity({
        category: category || undefined,
        actorRole: role || undefined,
        search: query || undefined,
        page,
        pageSize: PAGE_SIZE,
      })
      .then((d) => !cancelled && setData(d))
      .catch((err) => !cancelled && setError(apiErrors(err).message));
    return () => {
      cancelled = true;
    };
  }, [category, role, query, page]);

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <>
      <PageHeader
        title="Activity"
        description="Who did what on the platform: created or published a subject, added a lesson, posted an announcement, approved a payment, and more."
      />
      <div className="space-y-5">
        <Segmented
          label="Type of activity"
          value={category || 'all'}
          onChange={(v) => {
            setCategory(v === 'all' ? '' : (v as ActivityCategory));
            setPage(1);
          }}
          options={[
            { value: 'all', label: 'Everything' },
            ...ACTIVITY_CATEGORIES.map((c) => ({ value: c, label: ACTIVITY_CATEGORY_LABEL[c] })),
          ]}
        />
        <Toolbar>
          <SearchInput value={search} onChange={setSearch} placeholder="Search by person’s name or email" />
          <Select
            label="Done by"
            className="sm:w-48 [&_label]:sr-only"
            value={role}
            onChange={(e) => {
              setRole(e.target.value as Role | '');
              setPage(1);
            }}
          >
            <option value="">Anyone</option>
            <option value="ADMIN">Admins</option>
            <option value="TEACHER">Teachers</option>
            <option value="STUDENT">Students</option>
            <option value="SUPER_ADMIN">Super admins</option>
          </Select>
        </Toolbar>

        <Alert>{error}</Alert>

        <section className="rounded-2xl border border-slate-200 bg-white px-5 py-2 shadow-card sm:px-6">
          {data ? (
            <ActivityFeed entries={data.items} empty="No activity matches these filters." />
          ) : (
            !error && (
              <div className="space-y-3 py-3">
                {[0, 1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-12 rounded-xl" />
                ))}
              </div>
            )
          )}
        </section>

        {data && <Pagination page={page} pages={pages} total={data.total} noun="entries" onChange={setPage} />}
      </div>
    </>
  );
}

'use client';

import { levelStreamLabel, LEVELS, STREAMS, type CatalogCourse } from '@lms/shared';
import { BookOpen, Compass } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { Dropdown } from '@/components/Dropdown';
import { Alert, buttonClass, CardGridSkeleton, EmptyState, PageHeader } from '@/components/ui';
import { CatalogCard } from '@/features/courses/components/CatalogCard';
import { enrollApi } from '@/lib/api';
import { apiErrors } from '@/lib/forms';

export default function Page() {
  const [courses, setCourses] = useState<CatalogCourse[] | null>(null);
  const [error, setError] = useState('');
  const [sort, setSort] = useState<MySort>('title');
  const groups = useMemo(() => (courses ? groupByStream(courses, sort) : []), [courses, sort]);

  useEffect(() => {
    enrollApi.myCourses().then(setCourses, (err) => setError(apiErrors(err).message));
  }, []);

  return (
    <>
      <PageHeader
        title="My subjects"
        description={
          courses && courses.length > 0
            ? `You have full access to ${courses.length} subject${courses.length === 1 ? '' : 's'}.`
            : 'Subjects you’re enrolled in appear here.'
        }
        actions={
          <Link href="/student/courses" className={buttonClass('secondary')}>
            <Compass className="h-4 w-4" aria-hidden />
            Browse subjects
          </Link>
        }
      />
      <div className="space-y-6">
        <Alert>{error}</Alert>
        {!courses && !error && <CardGridSkeleton count={3} />}
        {courses?.length === 0 && (
          <EmptyState
            icon={BookOpen}
            title="You haven’t enrolled in a subject yet"
            description="Find a class, watch a free preview lesson, and enroll when you’re ready."
            action={
              <Link href="/student/courses" className={buttonClass('primary')}>
                Browse subjects
              </Link>
            }
          />
        )}
        {courses && courses.length > 0 && (
          <>
            <div className="flex justify-end">
              <Dropdown label="Sort by" hideLabel className="sm:w-52" value={sort} onChange={setSort} options={MY_SORTS} />
            </div>
            {groups.map((g) => (
              <section key={g.label} aria-label={g.label}>
                {groups.length > 1 && <h2 className="mb-3 text-lg font-bold text-brand-600">{g.label}</h2>}
                <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {g.courses.map((c) => (
                    <li key={c.id}>
                      <CatalogCard
                        course={c}
                        href={c.viewer.firstLessonId ? `/student/learn/${c.viewer.firstLessonId}` : `/student/courses/${c.id}`}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </>
        )}
      </div>
    </>
  );
}

type MySort = 'title' | 'least' | 'most';
const MY_SORTS: { value: MySort; label: string }[] = [
  { value: 'title', label: 'Name (A–Z)' },
  { value: 'least', label: 'Least watched first' },
  { value: 'most', label: 'Most watched first' },
];

/** Groups subjects by grade / A/L stream (A/L streams first, then O/L, then grades), each group sorted. */
function groupByStream(courses: CatalogCourse[], sort: MySort) {
  const rank = (c: CatalogCourse) =>
    c.level === 'AL' ? (c.stream ? STREAMS.indexOf(c.stream) : STREAMS.length) : 100 + (c.level ? LEVELS.length - LEVELS.indexOf(c.level) : 50);
  const watched = (c: CatalogCourse) => c.progress?.percent ?? 0;
  const sorted = [...courses].sort(
    (a, b) =>
      (sort === 'least' ? watched(a) - watched(b) : sort === 'most' ? watched(b) - watched(a) : 0) || a.title.localeCompare(b.title),
  );
  const groups = new Map<string, { label: string; rank: number; courses: CatalogCourse[] }>();
  for (const c of sorted) {
    const label = levelStreamLabel(c.level, c.stream) ?? 'Other subjects';
    if (!groups.has(label)) groups.set(label, { label, rank: rank(c), courses: [] });
    groups.get(label)!.courses.push(c);
  }
  return [...groups.values()].sort((a, b) => a.rank - b.rank);
}

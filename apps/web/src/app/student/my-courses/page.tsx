'use client';

import type { CatalogCourse } from '@lms/shared';
import { BookOpen, Compass } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Alert, buttonClass, CardGridSkeleton, EmptyState, PageHeader } from '@/components/ui';
import { CatalogCard } from '@/features/courses/components/CatalogCard';
import { enrollApi } from '@/lib/api';
import { apiErrors } from '@/lib/forms';

export default function Page() {
  const [courses, setCourses] = useState<CatalogCourse[] | null>(null);
  const [error, setError] = useState('');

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
          <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {courses.map((c) => (
              <li key={c.id}>
                <CatalogCard
                  course={c}
                  href={c.viewer.firstLessonId ? `/student/learn/${c.viewer.firstLessonId}` : `/student/courses/${c.id}`}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

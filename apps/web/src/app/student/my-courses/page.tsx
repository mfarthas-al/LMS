'use client';

import type { CatalogCourse } from '@lms/shared';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Alert } from '@/components/ui';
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
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">My courses</h1>
        <p className="mt-1 text-sm text-slate-600">Courses you’re enrolled in.</p>
      </div>
      <Alert>{error}</Alert>
      {!courses && !error && <p className="py-10 text-center text-sm text-slate-500">Loading…</p>}
      {courses?.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-sm text-slate-600">You haven’t enrolled in a course yet.</p>
          <Link
            href="/student/courses"
            className="mt-4 inline-block rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Browse courses
          </Link>
        </div>
      )}
      {courses && courses.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
  );
}

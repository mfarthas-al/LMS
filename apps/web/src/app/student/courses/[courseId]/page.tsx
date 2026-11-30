'use client';

import { formatLkr, MEDIUM_LABEL, type CatalogCourseDetail } from '@lms/shared';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Alert, Badge, Button, Spinner } from '@/components/ui';
import { ViewerBadge } from '@/features/courses/components/CatalogCard';
import { enrollApi } from '@/lib/api';
import { apiErrors } from '@/lib/forms';

const linkButton =
  'inline-flex w-full items-center justify-center rounded-lg px-4 py-2.5 text-sm font-semibold transition';

export default function Page() {
  const { courseId } = useParams<{ courseId: string }>();
  const router = useRouter();
  const [course, setCourse] = useState<CatalogCourseDetail | null>(null);
  const [error, setError] = useState('');
  const [enrolling, setEnrolling] = useState(false);

  useEffect(() => {
    enrollApi.course(courseId).then(setCourse, (err) => setError(apiErrors(err).message));
  }, [courseId]);

  if (error && !course) {
    return (
      <div className="space-y-4">
        <Alert>{error}</Alert>
        <Link href="/student/courses" className="text-sm font-medium text-indigo-600">
          ← Browse courses
        </Link>
      </div>
    );
  }
  if (!course) return <Spinner />;

  const v = course.viewer;
  const free = course.priceCents === 0;
  const lessonCount = course.units.reduce((n, u) => n + u.lessons.length, 0);

  async function enrollFree() {
    setEnrolling(true);
    setError('');
    try {
      const updated = await enrollApi.enrollFree(courseId);
      setCourse(updated);
      if (updated.viewer.firstLessonId) router.push(`/student/learn/${updated.viewer.firstLessonId}`);
    } catch (err) {
      setError(apiErrors(err).message);
    } finally {
      setEnrolling(false);
    }
  }

  return (
    <div className="space-y-6">
      <Link href="/student/courses" className="text-sm font-medium text-indigo-600 hover:text-indigo-700">
        ← Browse courses
      </Link>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0 space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight">{course.title}</h1>
              <ViewerBadge course={course} />
            </div>
            <p className="mt-1 text-sm text-slate-600">
              {[course.grade, course.subject, course.medium && MEDIUM_LABEL[course.medium]].filter(Boolean).join(' · ')}
            </p>
            <p className="mt-1 text-sm text-slate-500">Teacher: {course.teacher.name}</p>
            {course.description && <p className="mt-4 whitespace-pre-line text-sm text-slate-700">{course.description}</p>}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="font-semibold">Course content</h2>
              <p className="text-sm text-slate-500">
                {course.units.length} unit{course.units.length === 1 ? '' : 's'} · {lessonCount} lesson{lessonCount === 1 ? '' : 's'}
              </p>
            </div>
            <ol className="divide-y divide-slate-100">
              {course.units.map((u, ui) => (
                <li key={u.id} className="px-5 py-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Unit {ui + 1}</p>
                  <p className="font-medium">{u.title}</p>
                  <ul className="mt-2 space-y-1">
                    {u.lessons.map((l) => {
                      const open = l.hasVideo && (v.status === 'enrolled' || l.isFreePreview);
                      return (
                        <li key={l.id} className="flex items-center gap-2 text-sm">
                          <span className="w-4 text-center text-xs text-slate-400" aria-hidden>
                            {open ? '•' : '🔒'}
                          </span>
                          {open ? (
                            <Link href={`/student/learn/${l.id}`} className="text-indigo-700 hover:underline">
                              {l.title}
                            </Link>
                          ) : (
                            <span className="text-slate-600">{l.title}</span>
                          )}
                          {l.isFreePreview && v.status !== 'enrolled' && <Badge tone="indigo">Free preview</Badge>}
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-white p-6 lg:sticky lg:top-6">
          <p className="text-3xl font-semibold">{formatLkr(course.priceCents)}</p>
          {!free && <p className="-mt-3 text-sm text-slate-500">One payment · full course access</p>}
          <Alert>{error}</Alert>

          {v.status === 'enrolled' && (
            <>
              <Alert kind="success">You’re enrolled in this course.</Alert>
              {v.firstLessonId && (
                <Link href={`/student/learn/${v.firstLessonId}`} className={`${linkButton} bg-indigo-600 text-white hover:bg-indigo-700`}>
                  Start learning
                </Link>
              )}
            </>
          )}

          {v.status === 'pending' && (
            <Alert kind="info">
              Your payment slip is being checked. You’ll get access as soon as an admin approves it.{' '}
              <Link href="/student/payments" className="font-medium underline">
                View payments
              </Link>
            </Alert>
          )}

          {v.status === 'rejected' && (
            <Alert>
              Your last payment slip was rejected{v.rejectReason ? `: ${v.rejectReason}` : '.'} You can upload a new one.
            </Alert>
          )}

          {(v.status === 'none' || v.status === 'rejected') &&
            (free ? (
              <Button className="w-full" loading={enrolling} onClick={enrollFree}>
                Enroll for free
              </Button>
            ) : (
              <Link href={`/student/checkout/${course.id}`} className={`${linkButton} bg-indigo-600 text-white hover:bg-indigo-700`}>
                {v.status === 'rejected' ? 'Upload a new slip' : 'Enroll — pay by bank slip'}
              </Link>
            ))}

          {v.status !== 'enrolled' && v.firstLessonId && (
            <Link
              href={`/student/learn/${v.firstLessonId}`}
              className={`${linkButton} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}
            >
              Watch free preview
            </Link>
          )}
        </aside>
      </div>
    </div>
  );
}

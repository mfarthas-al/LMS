'use client';

import { formatLkr, type CatalogCourse, type ContinueWatchingItem, type StudentPayment } from '@lms/shared';
import { ArrowRight, Bookmark, BookOpen, Clock, Compass, PlayCircle, Receipt } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { buttonClass } from '@/components/button-class';
import { Alert, EmptyState, Skeleton, StatCard } from '@/components/ui';
import { CourseTable } from '@/features/extras/CourseTable';
import { HeroBanner, heroButton } from '@/features/extras/HeroBanner';
import { useSaved } from '@/features/extras/saved';
import { ForYou } from '@/features/feed/ForYou';
import { ContinueWatching } from '@/features/progress/ContinueWatching';
import { MonthCalendar } from '@/features/extras/widgets';
import { formatDate, PaymentStatusBadge } from '@/features/payments/components/shared';
import { enrollApi, learnApi } from '@/lib/api';
import { apiErrors } from '@/lib/forms';

function learnHref(c: CatalogCourse) {
  return c.viewer.firstLessonId ? `/student/learn/${c.viewer.firstLessonId}` : `/student/courses/${c.id}`;
}

export default function Page() {
  const { user } = useAuth();
  const saved = useSaved(user?.id);
  const [courses, setCourses] = useState<CatalogCourse[] | null>(null);
  const [payments, setPayments] = useState<StudentPayment[] | null>(null);
  const [resume, setResume] = useState<ContinueWatchingItem[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    enrollApi.myCourses().then(setCourses, (err) => setError(apiErrors(err).message));
    enrollApi.myPayments().then(setPayments, () => setPayments([]));
    learnApi.continueWatching().then(setResume, () => setResume([]));
  }, []);

  const lessons = courses?.reduce((n, c) => n + c.lessonCount, 0) ?? 0;
  const inReview = payments?.filter((p) => p.status === 'PENDING_REVIEW').length ?? 0;
  const featured = courses?.[0];
  const firstName = user?.name.split(' ')[0] ?? '';

  return (
    <div className="grid grid-cols-1 items-start gap-8 2xl:grid-cols-[minmax(0,1fr)_21rem] xl:grid-cols-[minmax(0,1fr)_19rem]">
      {/* Main column */}
      <div className="min-w-0 space-y-8">
        <HeroBanner
          eyebrow={new Date().toLocaleDateString('en-LK', { weekday: 'long', month: 'long', day: 'numeric' })}
          title={
            <>
              Hello {firstName}! <span aria-hidden>👋</span>
            </>
          }
          subtitle="It’s good to see you again. Pick up where you left off, or find something new to learn."
          actions={
            <>
              {featured && (
                <Link
                  href={resume?.[0] ? `/student/learn/${resume[0].lessonId}` : learnHref(featured)}
                  className={heroButton.primary}
                >
                  <PlayCircle className="h-4 w-4" aria-hidden />
                  Continue learning
                </Link>
              )}
              <Link href="/student/courses" className={featured ? heroButton.secondary : heroButton.primary}>
                <Compass className="h-4 w-4" aria-hidden />
                Explore subjects
              </Link>
            </>
          }
        />

        <Alert>{error}</Alert>

        <ContinueWatching items={resume} />

        <ForYou />

        {/* My courses table */}
        <section className="surface p-5 sm:p-7">
          <div className="mb-5 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-[-0.03em] text-brand-600">My subjects</h2>
              <p className="mt-0.5 text-sm text-slate-500">Subjects you have full access to.</p>
            </div>
            {courses && courses.length > 0 && (
              <Link href="/student/my-courses" className={buttonClass('ghost', 'sm')}>
                View all
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            )}
          </div>
          {!courses && !error && (
            <div className="space-y-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-16 rounded-xl" />
              ))}
            </div>
          )}
          {courses?.length === 0 && (
            <EmptyState
              icon={BookOpen}
              title="No subjects yet"
              description="Find a class, watch the free preview, and enroll when you’re ready."
              action={
                <Link href="/student/courses" className={buttonClass('primary')}>
                  Explore subjects
                </Link>
              }
              className="border-0 bg-slate-50"
            />
          )}
          {courses && courses.length > 0 && (
            <CourseTable courses={courses.slice(0, 6)} hrefFor={learnHref} actionFor={() => 'Watch'} />
          )}
        </section>
      </div>

      {/* Side column */}
      <aside className="space-y-8">
        <section>
          <h2 className="mb-4 text-2xl font-bold tracking-[-0.03em] text-brand-600">Statistics</h2>
          <div className="grid grid-cols-2 gap-4">
            <StatCard label="Enrolled subjects" value={courses ? courses.length : '–'} icon={BookOpen} tone="brand" />
            <StatCard label="Lessons unlocked" value={courses ? lessons : '–'} icon={PlayCircle} tone="amber" />
            <StatCard label="Saved subjects" value={saved.ids.length} icon={Bookmark} tone="green" />
            <StatCard label="Payments in review" value={payments ? inReview : '–'} icon={Clock} tone="slate" />
          </div>
        </section>

        <MonthCalendar />

        <section className="surface p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-bold tracking-tight text-brand-600">Payment activity</h2>
            <Link href="/student/payments" className="text-sm font-medium text-brand-600 hover:text-brand-700">
              View all
            </Link>
          </div>
          {!payments && <Skeleton className="h-24 rounded-xl" />}
          {payments?.length === 0 && (
            <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
              <Receipt className="h-4 w-4 shrink-0" aria-hidden />
              No payments yet.
            </div>
          )}
          {payments && payments.length > 0 && (
            <ul className="divide-y divide-slate-200/70">
              {payments.slice(0, 4).map((p) => (
                <li key={p.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">{p.course.title}</p>
                    <p className="text-xs text-slate-500">
                      {formatLkr(p.slipAmountCents ?? p.amountCents)} · {formatDate(p.createdAt)}
                    </p>
                  </div>
                  <PaymentStatusBadge status={p.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </aside>
    </div>
  );
}

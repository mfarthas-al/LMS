'use client';

import { formatLkr, type CatalogCourse, type StudentPayment } from '@lms/shared';
import { ArrowRight, BookOpen, Clock, Compass, CreditCard, Layers, PlayCircle, Receipt } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AccountPanel } from '@/components/auth/AccountPanel';
import { useAuth } from '@/components/auth/AuthProvider';
import { Alert, Avatar, buttonClass, EmptyState, PageHeader, SectionHeader, Skeleton, StatCard } from '@/components/ui';
import { courseMeta } from '@/features/courses/components/CatalogCard';
import { CourseCover } from '@/features/courses/components/CourseCover';
import { formatDate, PaymentStatusBadge } from '@/features/payments/components/shared';
import { enrollApi } from '@/lib/api';
import { apiErrors } from '@/lib/forms';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

function learnHref(c: CatalogCourse) {
  return c.viewer.firstLessonId ? `/student/learn/${c.viewer.firstLessonId}` : `/student/courses/${c.id}`;
}

export default function Page() {
  const { user } = useAuth();
  const [courses, setCourses] = useState<CatalogCourse[] | null>(null);
  const [payments, setPayments] = useState<StudentPayment[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    enrollApi.myCourses().then(setCourses, (err) => setError(apiErrors(err).message));
    enrollApi.myPayments().then(setPayments, () => setPayments([]));
  }, []);

  const lessons = courses?.reduce((n, c) => n + c.lessonCount, 0) ?? 0;
  const units = courses?.reduce((n, c) => n + c.unitCount, 0) ?? 0;
  const inReview = payments?.filter((p) => p.status === 'PENDING_REVIEW').length ?? 0;
  const featured = courses?.[0];

  return (
    <>
      <PageHeader
        eyebrow={new Date().toLocaleDateString('en-LK', { weekday: 'long', month: 'long', day: 'numeric' })}
        title={`${greeting()}, ${user?.name.split(' ')[0] ?? ''}`}
        description="Pick up where you left off, or find something new to learn."
        actions={
          <Link href="/student/courses" className={buttonClass('secondary')}>
            <Compass className="h-4 w-4" aria-hidden />
            Browse courses
          </Link>
        }
      />

      <Alert>{error}</Alert>

      {/* Key statistics */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard label="Enrolled courses" value={courses ? courses.length : '–'} icon={BookOpen} />
        <StatCard label="Lessons unlocked" value={courses ? lessons : '–'} icon={PlayCircle} tone="slate" />
        <StatCard label="Units" value={courses ? units : '–'} icon={Layers} tone="slate" />
        <StatCard
          label="Payments in review"
          value={payments ? inReview : '–'}
          icon={Clock}
          tone={inReview > 0 ? 'amber' : 'slate'}
          hint={inReview > 0 ? 'Access starts once an admin approves' : 'Nothing waiting'}
        />
      </div>

      <div className="mt-10 grid gap-8 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-10">
          {/* Continue learning */}
          <section>
            <SectionHeader title="Continue learning" />
            {!courses && !error ? (
              <Skeleton className="h-48 rounded-2xl" />
            ) : featured ? (
              <Link
                href={learnHref(featured)}
                className="group grid overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card transition hover:border-slate-300 hover:shadow-raised sm:grid-cols-[16rem_1fr]"
              >
                <CourseCover
                  id={featured.id}
                  title={featured.title}
                  subject={featured.subject}
                  grade={featured.grade}
                  size="lg"
                  className="aspect-[16/9] sm:aspect-auto sm:h-full"
                />
                <div className="flex flex-col p-6">
                  <p className="text-xs font-medium uppercase tracking-[0.06em] text-slate-500">
                    {courseMeta(featured) || 'Course'}
                  </p>
                  <h3 className="mt-1.5 text-lg font-semibold leading-snug group-hover:text-brand-700">{featured.title}</h3>
                  <div className="mt-3 flex items-center gap-2 text-sm text-slate-600">
                    <Avatar name={featured.teacher.name} size="sm" />
                    {featured.teacher.name}
                  </div>
                  <p className="mt-3 text-sm text-slate-500">
                    {featured.unitCount} unit{featured.unitCount === 1 ? '' : 's'} · {featured.lessonCount} lesson
                    {featured.lessonCount === 1 ? '' : 's'}
                  </p>
                  <span className={buttonClass('primary', 'md', 'mt-6 w-fit')}>
                    <PlayCircle className="h-4 w-4" aria-hidden />
                    {featured.viewer.firstLessonId ? 'Resume course' : 'Open course'}
                  </span>
                </div>
              </Link>
            ) : (
              <EmptyState
                icon={BookOpen}
                title="Start your first course"
                description="Browse the catalogue, watch free preview lessons, and enroll when you’re ready."
                action={
                  <Link href="/student/courses" className={buttonClass('primary')}>
                    Browse courses
                  </Link>
                }
              />
            )}
          </section>

          {/* Enrolled courses */}
          {courses && courses.length > 1 && (
            <section>
              <SectionHeader
                title="Your courses"
                description={`${courses.length} courses with full access`}
                actions={
                  <Link
                    href="/student/my-courses"
                    className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700"
                  >
                    View all <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                }
              />
              <ul className="divide-y divide-slate-200/70 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
                {courses.slice(1, 6).map((c) => (
                  <li key={c.id}>
                    <Link href={learnHref(c)} className="group flex items-center gap-4 px-4 py-3.5 transition hover:bg-slate-50/70 sm:px-5">
                      <CourseCover
                        id={c.id}
                        title={c.title}
                        subject={c.subject}
                        grade={c.grade}
                        size="sm"
                        className="h-12 w-16 shrink-0 rounded-lg"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold group-hover:text-brand-700">{c.title}</p>
                        <p className="truncate text-xs text-slate-500">
                          {c.teacher.name} · {c.lessonCount} lessons
                        </p>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-brand-600" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {/* Side column: payment activity */}
        <aside className="min-w-0 space-y-8">
          <section>
            <SectionHeader
              title="Payment activity"
              actions={
                <Link href="/student/payments" className="text-sm font-semibold text-brand-600 hover:text-brand-700">
                  View all
                </Link>
              }
            />
            <div className="rounded-2xl border border-slate-200 bg-white shadow-card">
              {!payments ? (
                <div className="space-y-3 p-5">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                </div>
              ) : payments.length === 0 ? (
                <div className="flex items-center gap-3 p-5 text-sm text-slate-500">
                  <Receipt className="h-5 w-5 text-slate-400" aria-hidden />
                  No payments yet.
                </div>
              ) : (
                <ul className="divide-y divide-slate-200/70">
                  {payments.slice(0, 4).map((p) => (
                    <li key={p.id} className="px-5 py-4">
                      <div className="flex items-start justify-between gap-3">
                        <p className="min-w-0 truncate text-sm font-medium text-slate-900">{p.course.title}</p>
                        <PaymentStatusBadge status={p.status} />
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {formatLkr(p.slipAmountCents ?? p.amountCents)} · {formatDate(p.createdAt)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <section className="rounded-2xl bg-slate-100 p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <CreditCard className="h-4 w-4 text-brand-600" aria-hidden />
              Paying by bank slip
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Upload a clear photo of your slip from the course page. You get access as soon as an admin checks it.
            </p>
          </section>
        </aside>
      </div>

      <section className="mt-12">
        <SectionHeader title="Account & security" description="Your profile and the devices you’re signed in on." />
        <AccountPanel />
      </section>
    </>
  );
}

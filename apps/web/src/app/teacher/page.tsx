'use client';

import { formatLkr, type CourseSummary, type TeacherEarnings, type TeacherOverview } from '@lms/shared';
import { ArrowRight, BookOpen, CheckCircle2, Circle, FolderPlus, GraduationCap, HandCoins, Layers, PlayCircle, Plus, Send, Users } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { Alert, Badge, buttonClass, EmptyState, SectionHeader, Skeleton, StatCard } from '@/components/ui';
import { HeroBanner, heroButton } from '@/features/extras/HeroBanner';
import { CourseCover } from '@/features/courses/components/CourseCover';
import { rangeDays, rs } from '@/features/finance/shared';
import { communityApi, coursesApi, financeApi } from '@/lib/api';
import { apiErrors } from '@/lib/forms';
import { cn } from '@/lib/utils';

type Overview = { courses: CourseSummary[]; total: number; published: number; drafts: number };

export default function Page() {
  const { user } = useAuth();
  const [data, setData] = useState<Overview | null>(null);
  const [students, setStudents] = useState<TeacherOverview | null>(null);
  const [error, setError] = useState('');
  const [money, setMoney] = useState<TeacherEarnings | null>(null);

  useEffect(() => {
    financeApi.earnings(rangeDays({ preset: 'this_month' })).then(setMoney, () => setMoney(null));
  }, []);

  useEffect(() => {
    communityApi.teacherOverview().then(setStudents, () => setStudents({ students: 0, enrollments: 0 }));
  }, []);

  useEffect(() => {
    Promise.all([
      coursesApi.list({ pageSize: 100 }),
      coursesApi.list({ status: 'published', pageSize: 1 }),
      coursesApi.list({ status: 'draft', pageSize: 1 }),
    ]).then(
      ([all, pub, draft]) => setData({ courses: all.items, total: all.total, published: pub.total, drafts: draft.total }),
      (err) => setError(apiErrors(err).message),
    );
  }, []);

  const lessons = data?.courses.reduce((n, c) => n + c.lessonCount, 0) ?? 0;
  const units = data?.courses.reduce((n, c) => n + c.unitCount, 0) ?? 0;
  const recent = data?.courses.slice(0, 5) ?? [];
  const firstName = user?.name.split(' ')[0];

  const steps = [
    { done: (data?.total ?? 0) > 0, label: 'Create a subject', text: 'Level, exam year, subject and medium.' },
    { done: units > 0, label: 'Add units', text: 'Each unit has its own price.' },
    { done: lessons > 0, label: 'Add lessons', text: 'Paste an Unlisted YouTube link for each.' },
    { done: (data?.published ?? 0) > 0, label: 'Publish', text: 'Students can find and enroll.' },
  ];
  const stepsDone = steps.filter((s) => s.done).length;

  return (
    <>
      <HeroBanner
        className="mb-8"
        eyebrow="Teacher"
        title={<>Hello {firstName}! <span aria-hidden>👋</span></>}
        subtitle="Build your subjects, add lessons and publish them for your students."
        actions={
          <>
            <Link href="/teacher/courses/new" className={heroButton.primary}>
              <Plus className="h-4 w-4" aria-hidden />
              New subject
            </Link>
            <Link href="/teacher/students" className={heroButton.secondary}>
              <GraduationCap className="h-4 w-4" aria-hidden />
              My students
            </Link>
          </>
        }
      />

      <Alert>{error}</Alert>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {data && students ? (
          <>
            <StatCard
              label="Students"
              value={students.students.toLocaleString()}
              icon={GraduationCap}
              hint={`${students.enrollments.toLocaleString()} subject enrollment${students.enrollments === 1 ? '' : 's'}`}
            />
            <StatCard label="Subjects" value={data.total} icon={BookOpen} tone="amber" hint={`${data.drafts} in draft`} />
            <StatCard label="Published" value={data.published} icon={Send} tone="green" hint="Visible to students" />
            <StatCard label="Lessons" value={lessons} icon={PlayCircle} tone="slate" hint={`Across ${units} unit${units === 1 ? '' : 's'}`} />
          </>
        ) : (
          !error && [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[7.5rem] rounded-2xl" />)
        )}
      </div>

      {/* Money this month */}
      {money && (
        <Link
          href="/teacher/earnings"
          className="group mt-4 flex flex-col gap-3 rounded-3xl bg-white p-5 ring-1 ring-black/[0.05] transition hover:ring-brand-600/20 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <HandCoins className="h-5 w-5" aria-hidden />
            </span>
            <div>
              <p className="text-sm text-slate-500">Your share this month</p>
              <p className="text-xl font-bold tabular-nums text-brand-600">{rs(money.earnedCents)}</p>
            </div>
          </div>
          <div className="flex items-center gap-6 text-sm">
            <div>
              <p className="text-slate-500">Balance due to you</p>
              <p className="font-semibold tabular-nums text-slate-900">{rs(money.balanceCents)}</p>
            </div>
            <span className="inline-flex items-center gap-1 font-semibold text-brand-600">
              Earnings <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden />
            </span>
          </div>
        </Link>
      )}

      <div className="mt-10 grid grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,1fr)_22rem]">
        {/* Recent courses */}
        <section className="min-w-0">
          <SectionHeader
            title="Your subjects"
            description="Open a subject to edit units, lessons and publishing."
            actions={
              data && data.total > 0 ? (
                <Link href="/teacher/courses" className={buttonClass('ghost', 'sm')}>
                  View all
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              ) : undefined
            }
          />
          {!data && !error && (
            <div className="space-y-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-20 rounded-2xl" />
              ))}
            </div>
          )}
          {data && recent.length === 0 && (
            <EmptyState
              icon={FolderPlus}
              title="No subjects yet"
              description="Create your first subject to start adding units and lessons."
              action={
                <Link href="/teacher/courses/new" className={buttonClass('primary')}>
                  Create a subject
                </Link>
              }
            />
          )}
          {recent.length > 0 && (
            <ul className="divide-y divide-slate-200/70 overflow-hidden surface">
              {recent.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/teacher/courses/${c.id}`}
                    className="group flex items-center gap-4 px-4 py-3.5 transition hover:bg-slate-50/70 sm:px-5"
                  >
                    <CourseCover
                      id={c.id}
                      title={c.title}
                      subject={c.subject}
                      grade={c.grade}
                      size="sm"
                      className="hidden h-14 w-20 shrink-0 rounded-lg sm:block"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900 group-hover:text-brand-700">{c.title}</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Layers className="h-3.5 w-3.5" aria-hidden />
                          {c.unitCount} unit{c.unitCount === 1 ? '' : 's'}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <PlayCircle className="h-3.5 w-3.5" aria-hidden />
                          {c.lessonCount} lesson{c.lessonCount === 1 ? '' : 's'}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3.5 w-3.5" aria-hidden />
                          {c.enrolledCount} student{c.enrolledCount === 1 ? '' : 's'}
                        </span>
                        <span>{c.priceCents === 0 ? 'Free' : `All units ${formatLkr(c.priceCents)}`}</span>
                      </p>
                    </div>
                    {c.isPublished ? (
                      <Badge tone="green" dot>
                        Published
                      </Badge>
                    ) : (
                      <Badge tone="amber" dot>
                        Draft
                      </Badge>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Publishing checklist */}
        <aside className="surface p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold tracking-tight text-brand-600">Publishing checklist</h2>
            <span className="text-xs font-medium text-slate-500">
              {stepsDone}/{steps.length}
            </span>
          </div>
          <div className="mt-3 h-1.5 rounded-full bg-slate-100">
            <div
              className="h-1.5 rounded-full bg-brand-600 transition-all"
              style={{ width: `${(stepsDone / steps.length) * 100}%` }}
            />
          </div>
          <ol className="mt-5 space-y-4">
            {steps.map((s) => (
              <li key={s.label} className="flex gap-3">
                {s.done ? (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-label="Done" />
                ) : (
                  <Circle className="mt-0.5 h-5 w-5 shrink-0 text-slate-300" aria-label="To do" />
                )}
                <div>
                  <p className={cn('text-sm font-medium', s.done ? 'text-slate-500 line-through decoration-slate-300' : 'text-slate-900')}>
                    {s.label}
                  </p>
                  <p className="text-xs text-slate-500">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </aside>
      </div>

    </>
  );
}

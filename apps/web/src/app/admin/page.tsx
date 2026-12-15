'use client';

import { formatLkr, type ActivityEntry, type AdminPaymentRow } from '@lms/shared';
import {
  ArrowRight,
  BookOpen,
  CircleCheck,
  CreditCard,
  GraduationCap,
  History,
  Megaphone,
  Presentation,
  Receipt,
  Settings,
  Users,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { Alert, Avatar, buttonClass, EmptyState, SectionHeader, Skeleton, StatCard } from '@/components/ui';
import { ActivityFeed } from '@/features/admin/components/ActivityFeed';
import { HeroBanner, heroButton } from '@/features/extras/HeroBanner';
import { formatDate } from '@/features/payments/components/shared';
import { authApi, communityApi, coursesApi, enrollApi } from '@/lib/api';
import { apiErrors } from '@/lib/forms';

type Overview = {
  students: number;
  teachers: number;
  teachersWaiting: number;
  published: number;
  courses: number;
  pendingTotal: number;
  pending: AdminPaymentRow[];
};

const LINKS: { href: string; icon: LucideIcon; title: string; text: string }[] = [
  { href: '/admin/users', icon: Users, title: 'Users', text: 'Create accounts, reset passwords and disable access.' },
  { href: '/admin/courses', icon: BookOpen, title: 'Subjects', text: 'Create, edit and publish subjects for any teacher.' },
  { href: '/admin/announcements', icon: Megaphone, title: 'Announcements', text: 'Post news and seminars for everyone.' },
  { href: '/admin/activity', icon: History, title: 'Activity', text: 'Who created, edited or published what.' },
  { href: '/admin/payments', icon: CreditCard, title: 'Payments', text: 'Check bank slips and approve students for their subjects.' },
  { href: '/admin/settings', icon: Settings, title: 'Settings', text: 'The bank account students deposit subject fees into.' },
];

export default function Page() {
  const { user } = useAuth();
  const [data, setData] = useState<Overview | null>(null);
  const [activity, setActivity] = useState<ActivityEntry[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    communityApi.activity({ category: 'content', pageSize: 6 }).then(
      (d) => setActivity(d.items),
      () => setActivity([]),
    );
  }, []);

  useEffect(() => {
    Promise.all([
      authApi.admin.listUsers({ role: 'STUDENT', pageSize: 1 }),
      authApi.admin.listUsers({ role: 'TEACHER', status: 'active', pageSize: 1 }),
      authApi.admin.listUsers({ role: 'TEACHER', status: 'pending', pageSize: 1 }),
      coursesApi.list({ status: 'published', pageSize: 1 }),
      coursesApi.list({ pageSize: 1 }),
      enrollApi.admin.payments({ status: 'PENDING_REVIEW', pageSize: 5 }),
    ]).then(
      ([students, teachers, waiting, published, courses, pending]) =>
        setData({
          students: students.total,
          teachers: teachers.total,
          teachersWaiting: waiting.total,
          published: published.total,
          courses: courses.total,
          pendingTotal: pending.total,
          pending: pending.items,
        }),
      (err) => setError(apiErrors(err).message),
    );
  }, []);

  const firstName = user?.name.split(' ')[0];

  return (
    <>
      <HeroBanner
        className="mb-8"
        eyebrow={new Date().toLocaleDateString('en-LK', { weekday: 'long', day: 'numeric', month: 'long' })}
        title={<>Hello {firstName}! <span aria-hidden>👋</span></>}
        subtitle="Here’s what needs your attention across the platform."
        actions={
          <Link href="/admin/payments" className={heroButton.primary}>
            Review payments
          </Link>
        }
      />

      <Alert>{error}</Alert>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {data ? (
          <>
            <StatCard
              label="Payments in review"
              value={data.pendingTotal}
              icon={Receipt}
              tone={data.pendingTotal > 0 ? 'amber' : 'green'}
              hint={data.pendingTotal > 0 ? 'Waiting for approval' : 'All caught up'}
            />
            <StatCard label="Students" value={data.students.toLocaleString()} icon={GraduationCap} />
            <StatCard
              label="Teachers"
              value={data.teachers.toLocaleString()}
              icon={Presentation}
              tone={data.teachersWaiting > 0 ? 'amber' : 'slate'}
              hint={
                data.teachersWaiting > 0 ? (
                  <Link href="/admin/users?status=pending" className="font-medium underline underline-offset-2">
                    {data.teachersWaiting} waiting for approval
                  </Link>
                ) : undefined
              }
            />
            <StatCard
              label="Published subjects"
              value={data.published}
              icon={BookOpen}
              tone="green"
              hint={`${data.courses - data.published} in draft`}
            />
          </>
        ) : (
          !error && [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[7.5rem] rounded-2xl" />)
        )}
      </div>

      <div className="mt-10 grid grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,1fr)_22rem]">
        {/* Review queue */}
        <section className="min-w-0">
          <SectionHeader
            title="Needs review"
            description="Bank slips waiting for approval, oldest first."
            actions={
              data && data.pendingTotal > 0 ? (
                <Link href="/admin/payments" className={buttonClass('ghost', 'sm')}>
                  Review all
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              ) : undefined
            }
          />
          {!data && !error && (
            <div className="space-y-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-16 rounded-2xl" />
              ))}
            </div>
          )}
          {data && data.pending.length === 0 && (
            <EmptyState icon={CircleCheck} title="All caught up" description="No bank slips are waiting for review." />
          )}
          {data && data.pending.length > 0 && (
            <ul className="divide-y divide-slate-200/70 overflow-hidden surface">
              {data.pending.map((p) => (
                <li key={p.id}>
                  <Link
                    href="/admin/payments"
                    className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-slate-50/70 sm:px-5"
                  >
                    <Avatar name={p.student.name} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900">{p.student.name}</p>
                      <p className="truncate text-xs text-slate-500">{p.course.title}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-semibold tabular-nums">{formatLkr(p.slipAmountCents ?? p.amountCents)}</p>
                      <p className="text-xs text-slate-500">{formatDate(p.createdAt)}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-10">
            <SectionHeader
              title="Recent subject activity"
              description="Who created, edited or published subjects and lessons — admin or teacher."
              actions={
                <Link href="/admin/activity" className={buttonClass('ghost', 'sm')}>
                  View all
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              }
            />
            <div className="surface px-5 py-1">
              {activity ? (
                <ActivityFeed entries={activity} compact empty="No subject changes yet." />
              ) : (
                <Skeleton className="my-4 h-24 rounded-xl" />
              )}
            </div>
          </div>
        </section>

        {/* Shortcuts */}
        <aside>
          <SectionHeader title="Manage" />
          <ul className="divide-y divide-slate-200/70 overflow-hidden surface">
            {LINKS.map(({ href, icon: Icon, title, text }) => (
              <li key={href}>
                <Link href={href} className="group flex items-start gap-3 px-5 py-4 transition hover:bg-slate-50/70">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                    <Icon className="h-4 w-4" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900 group-hover:text-brand-700">{title}</p>
                    <p className="text-xs leading-relaxed text-slate-500">{text}</p>
                  </div>
                  <ArrowRight className="mt-2 h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand-600" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </aside>
      </div>

    </>
  );
}

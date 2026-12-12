'use client';

import type { TeacherEarnings } from '@lms/shared';
import { Banknote, Clock, FileText, HandCoins, ListChecks, Wallet } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Alert, Badge, buttonClass, PageHeader, Skeleton, StatCard, Table, tableHeadClass, tableRowClass } from '@/components/ui';
import { MonthlyColumns, RangePicker, rangeDays, rs, type Range } from '@/features/finance/shared';
import { financeApi } from '@/lib/api';
import { apiErrors } from '@/lib/forms';

/** The teacher's own money: what students paid for their subjects, their share, payouts and balance. */
export default function Page() {
  const [range, setRange] = useState<Range>({ preset: 'this_month' });
  const [data, setData] = useState<TeacherEarnings | null>(null);
  const [error, setError] = useState('');
  const days = rangeDays(range);

  useEffect(() => {
    let cancelled = false;
    setError('');
    financeApi
      .earnings(days)
      .then((d) => !cancelled && setData(d))
      .catch((err) => !cancelled && setError(apiErrors(err).message));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days.from, days.to]);

  const statementHref = `/teacher/earnings/statement?${new URLSearchParams(days as Record<string, string>)}`;

  return (
    <>
      <PageHeader
        title="Earnings"
        description={
          data
            ? `You get ${data.sharePercent}% of every approved payment for your subjects${data.byCourse.some((c) => c.sharePercent !== data.sharePercent) ? ' (some subjects have their own share)' : ''}.`
            : 'What students paid for your subjects and your share.'
        }
        actions={
          <>
            <Link href="/teacher/payments" className={buttonClass('secondary', 'md')}>
              <ListChecks className="h-4 w-4" aria-hidden /> Payments
            </Link>
            <Link href={statementHref} className={buttonClass('primary', 'md')}>
              <FileText className="h-4 w-4" aria-hidden /> Statement
            </Link>
          </>
        }
      />
      <RangePicker value={range} onChange={setRange} className="mb-6" />
      <Alert>{error}</Alert>

      {!data && !error && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-[9.5rem] rounded-3xl" />
          ))}
        </div>
      )}

      {data && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Students paid" value={rs(data.collectedCents)} icon={Banknote} hint="Approved payments" />
            <StatCard label="Your share" value={rs(data.earnedCents)} icon={HandCoins} tone="green" />
            <StatCard label="Paid to you" value={rs(data.paidCents)} icon={Wallet} tone="amber" hint="In this period" />
            <StatCard
              label="Balance due to you"
              value={rs(data.balanceCents)}
              icon={Clock}
              tone="slate"
              hint={data.inReviewCents > 0 ? `${rs(data.inReviewCents)} more in slips being checked` : 'All time'}
            />
          </div>

          <MonthlyColumns
            title="By month"
            months={data.monthly.map((m) => m.month)}
            series={[
              { label: 'Students paid', values: data.monthly.map((m) => m.grossCents) },
              { label: 'Your share', values: data.monthly.map((m) => m.earnedCents) },
            ]}
          />

          <section>
            <h2 className="mb-3 text-lg font-bold text-brand-600">By subject</h2>
            {data.byCourse.length === 0 ? (
              <p className="surface p-6 text-sm text-slate-500">You don’t have any subjects yet.</p>
            ) : (
              <Table tableClassName="min-w-[36rem]">
                <thead className={tableHeadClass}>
                  <tr>
                    <th>Subject</th>
                    <th className="text-right">Share</th>
                    <th className="text-right">Students</th>
                    <th className="text-right">Students paid</th>
                    <th className="text-right">Your share</th>
                  </tr>
                </thead>
                <tbody>
                  {data.byCourse.map((c) => (
                    <tr key={c.courseId} className={tableRowClass}>
                      <td className="font-semibold text-slate-900">
                        <Link href={`/teacher/payments?courseId=${c.courseId}`} className="hover:underline">
                          {c.title}
                        </Link>
                      </td>
                      <td className="text-right">
                        <Badge tone={c.sharePercent === data.sharePercent ? 'slate' : 'brand'}>{c.sharePercent}%</Badge>
                      </td>
                      <td className="text-right tabular-nums">{c.students}</td>
                      <td className="text-right tabular-nums">{rs(c.collectedCents)}</td>
                      <td className="text-right font-semibold tabular-nums text-slate-900">{rs(c.earnedCents)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
            <p className="mt-3 text-xs text-slate-500">
              Only approved payments count. Your share is fixed when a payment is approved, so later share changes don’t change past
              payments.
            </p>
          </section>
        </div>
      )}
    </>
  );
}

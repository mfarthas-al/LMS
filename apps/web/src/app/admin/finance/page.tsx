'use client';

import type { FinanceOverview } from '@lms/shared';
import { Banknote, Clock, Download, HandCoins, Landmark, PiggyBank, Plus, Receipt, Wallet } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Button, PageHeader, Skeleton, StatCard, Table, tableHeadClass, tableRowClass } from '@/components/ui';
import { DEFAULT_SHARE_LABEL, PayoutDialog, ShareDialog } from '@/features/finance/admin';
import { csvRupees, downloadCsv, MonthlyColumns, RangePicker, rangeDays, rangeText, rs, today, type Range } from '@/features/finance/shared';
import { financeApi } from '@/lib/api';
import { apiErrors } from '@/lib/forms';
import { cn } from '@/lib/utils';

type ShareEdit =
  | { kind: 'teacher'; id: string; name: string; current: number | null }
  | { kind: 'course'; id: string; name: string; current: number | null; teacherShare: number };

/** Super admin: income, teacher shares, commission, expenses, profit and what teachers are owed. */
export default function Page() {
  const [range, setRange] = useState<Range>({ preset: 'this_month' });
  const [data, setData] = useState<FinanceOverview | null>(null);
  const [error, setError] = useState('');
  const [payoutFor, setPayoutFor] = useState<string | null>(null);
  const [share, setShare] = useState<ShareEdit | null>(null);
  const [notice, setNotice] = useState('');
  const days = rangeDays(range);

  const load = useCallback(() => {
    setError('');
    return financeApi.overview(days).then(setData, (err) => setError(apiErrors(err).message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days.from, days.to]);

  useEffect(() => {
    load();
  }, [load]);

  function exportCsv() {
    if (!data) return;
    const period = rangeText(data.range.from, data.range.to);
    downloadCsv(
      `finance-${today()}.csv`,
      ['Section', 'Name', 'Teacher', 'Share %', 'Students', 'Gross (Rs)', 'Teacher share (Rs)', 'Commission (Rs)', 'Paid out (Rs)', 'Due now (Rs)'],
      [
        ['Period', period, null, null, null, null, null, null, null, null],
        ['Total', 'All', null, null, null, csvRupees(data.grossCents), csvRupees(data.teacherShareCents), csvRupees(data.commissionCents), csvRupees(data.paidToTeachersCents), csvRupees(data.dueToTeachersCents)],
        ['Total', 'Expenses', null, null, null, null, null, csvRupees(data.expensesCents), null, null],
        ['Total', 'Net profit', null, null, null, null, null, csvRupees(data.netProfitCents), null, null],
        ...data.teachers.map((t) => ['Teacher', t.name, null, t.sharePercent, t.students, csvRupees(t.grossCents), csvRupees(t.earnedCents), csvRupees(t.grossCents - t.earnedCents), csvRupees(t.paidCents), csvRupees(t.dueCents)]),
        ...data.courses.map((c) => ['Subject', c.title, c.teacherName, c.sharePercent, c.students, csvRupees(c.grossCents), csvRupees(c.teacherCents), csvRupees(c.platformCents), null, null]),
      ],
    );
  }

  const teacherOptions = data?.teachers.map((t) => ({ id: t.teacherId, name: t.name, dueCents: t.dueCents })) ?? [];

  return (
    <>
      <PageHeader
        title="Finance"
        description="Approved payments only. Teacher shares are fixed when each payment is approved."
        actions={
          <>
            <Button variant="secondary" icon={Download} onClick={exportCsv} disabled={!data}>
              Export CSV
            </Button>
            <Button icon={Plus} onClick={() => setPayoutFor('')} disabled={!data}>
              Record payout
            </Button>
          </>
        }
      />
      <RangePicker value={range} onChange={setRange} className="mb-6" />
      <Alert>{error}</Alert>
      <Alert kind="success">{notice}</Alert>

      {!data && !error && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <Skeleton key={i} className="h-[9.5rem] rounded-3xl" />
          ))}
        </div>
      )}

      {data && (
        <div className="space-y-10">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Gross income" value={rs(data.grossCents)} icon={Banknote} hint={data.inReviewCents ? `${rs(data.inReviewCents)} more in review` : 'Approved payments'} />
            <StatCard label="Teachers’ share" value={rs(data.teacherShareCents)} icon={HandCoins} tone="amber" />
            <StatCard label="Commission" value={rs(data.commissionCents)} icon={Landmark} tone="green" hint="Gross − teachers’ share" />
            <StatCard label="Expenses" value={rs(data.expensesCents)} icon={Receipt} tone="slate" />
            <StatCard label="Net profit" value={rs(data.netProfitCents)} icon={PiggyBank} tone="green" hint="Commission − expenses" />
            <StatCard label="Paid to teachers" value={rs(data.paidToTeachersCents)} icon={Wallet} hint="In this period" />
            <StatCard label="Due to teachers" value={rs(data.dueToTeachersCents)} icon={Clock} tone="amber" hint="All time, not yet paid" />
          </div>

          <MonthlyColumns
            title="Commission and expenses by month"
            months={data.monthly.map((m) => m.month)}
            series={[
              { label: 'Commission', values: data.monthly.map((m) => m.commissionCents) },
              { label: 'Expenses', values: data.monthly.map((m) => m.expensesCents) },
            ]}
          />

          <section>
            <h2 className="mb-3 text-lg font-bold text-brand-600">Teachers</h2>
            <Table tableClassName="min-w-[56rem]">
              <thead className={tableHeadClass}>
                <tr>
                  <th>Teacher</th>
                  <th className="text-right">Share</th>
                  <th className="text-right">Students</th>
                  <th className="text-right">Gross</th>
                  <th className="text-right">Earned</th>
                  <th className="text-right">Paid</th>
                  <th className="text-right">Due now</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.teachers.map((t) => (
                  <tr key={t.teacherId} className={tableRowClass}>
                    <td>
                      <Link href={`/admin/finance/teachers/${t.teacherId}`} className="font-semibold text-slate-900 hover:underline">
                        {t.name}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {t.courses} subject{t.courses === 1 ? '' : 's'}
                      </p>
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        onClick={() => setShare({ kind: 'teacher', id: t.teacherId, name: t.name, current: t.customShare })}
                        className="rounded-full hover:ring-2 hover:ring-brand-600/20"
                        aria-label={`Change ${t.name}’s share, now ${t.sharePercent}%`}
                      >
                        <Badge tone={t.customShare === null ? 'slate' : 'brand'}>{t.sharePercent}%</Badge>
                      </button>
                    </td>
                    <td className="text-right tabular-nums">{t.students}</td>
                    <td className="text-right tabular-nums">{rs(t.grossCents)}</td>
                    <td className="text-right tabular-nums">{rs(t.earnedCents)}</td>
                    <td className="text-right tabular-nums">{rs(t.paidCents)}</td>
                    <td className={cn('text-right font-semibold tabular-nums', t.dueCents > 0 ? 'text-coral-700' : 'text-slate-900')}>{rs(t.dueCents)}</td>
                    <td className="text-right">
                      <Button size="sm" variant="secondary" onClick={() => setPayoutFor(t.teacherId)}>
                        Pay
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </section>

          <section>
            <h2 className="mb-3 text-lg font-bold text-brand-600">Subjects</h2>
            <Table tableClassName="min-w-[52rem]">
              <thead className={tableHeadClass}>
                <tr>
                  <th>Subject</th>
                  <th className="text-right">Teacher’s share</th>
                  <th className="text-right">Students</th>
                  <th className="text-right">Gross</th>
                  <th className="text-right">Teacher</th>
                  <th className="text-right">Commission</th>
                </tr>
              </thead>
              <tbody>
                {data.courses.map((c) => (
                  <tr key={c.courseId} className={tableRowClass}>
                    <td>
                      <p className="font-semibold text-slate-900">{c.title}</p>
                      <p className="text-xs text-slate-500">{c.teacherName}</p>
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setShare({
                            kind: 'course',
                            id: c.courseId,
                            name: c.title,
                            current: c.customShare,
                            teacherShare: c.teacherSharePercent,
                          })
                        }
                        className="rounded-full hover:ring-2 hover:ring-brand-600/20"
                        aria-label={`Change the teacher’s share for ${c.title}, now ${c.sharePercent}%`}
                      >
                        <Badge tone={c.customShare === null ? 'slate' : 'brand'}>
                          {c.sharePercent}%{c.customShare !== null ? ' (own)' : ''}
                        </Badge>
                      </button>
                    </td>
                    <td className="text-right tabular-nums">{c.students}</td>
                    <td className="text-right tabular-nums">{rs(c.grossCents)}</td>
                    <td className="text-right tabular-nums">{rs(c.teacherCents)}</td>
                    <td className="text-right font-semibold tabular-nums text-slate-900">{rs(c.platformCents)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <p className="mt-3 text-xs text-slate-500">Click a share to change it. A subject’s own share overrides its teacher’s share.</p>
          </section>
        </div>
      )}

      {payoutFor !== null && (
        <PayoutDialog
          teachers={teacherOptions}
          teacherId={payoutFor || undefined}
          onClose={() => setPayoutFor(null)}
          onSaved={(p) => {
            setPayoutFor(null);
            setNotice(`Recorded ${rs(p.amountCents)} paid to ${p.teacher.name}.`);
            load();
          }}
        />
      )}

      {share && (
        <ShareDialog
          title={share.kind === 'teacher' ? `${share.name}’s share` : `Share for ${share.name}`}
          description={
            share.kind === 'teacher'
              ? 'The part of each payment this teacher gets, for subjects without their own share.'
              : 'Only for this subject. Overrides the teacher’s share.'
          }
          current={share.current}
          defaultLabel={share.kind === 'teacher' ? DEFAULT_SHARE_LABEL : `the teacher’s share (${share.teacherShare}%)`}
          onClose={() => setShare(null)}
          onSave={async (pct) => {
            if (share.kind === 'teacher') await financeApi.setTeacherShare(share.id, pct);
            else await financeApi.setCourseShare(share.id, pct);
            setShare(null);
            setNotice('Share saved. It applies to payments approved from now on.');
            await load();
          }}
        />
      )}
    </>
  );
}

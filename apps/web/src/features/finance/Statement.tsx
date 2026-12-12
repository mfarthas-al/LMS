'use client';

import type { TeacherStatement } from '@lms/shared';
import { Download, Printer } from 'lucide-react';
import { Button } from '@/components/ui';
import { cn } from '@/lib/utils';
import { csvRupees, dayLabel, downloadCsv, rangeText, rs, today } from './shared';

/**
 * A teacher's statement: opening balance, each earning and payout with the running balance,
 * closing balance. "Print / save as PDF" prints only this sheet (see .print-area in globals.css).
 */
export function StatementSheet({ data }: { data: TeacherStatement }) {
  function exportCsv() {
    downloadCsv(
      `statement-${data.teacher.name.replace(/\W+/g, '-').toLowerCase()}-${today()}.csv`,
      ['Date', 'Type', 'Details', 'Amount (Rs)', 'Balance (Rs)'],
      [
        [data.range.from ?? '', 'Opening balance', '', null, csvRupees(data.openingCents)],
        ...data.lines.map((l) => [l.date, l.kind === 'earning' ? 'Earning' : 'Payout', l.description, csvRupees(l.amountCents), csvRupees(l.balanceCents)]),
        [data.range.to ?? today(), 'Closing balance', '', null, csvRupees(data.closingCents)],
      ],
    );
  }

  return (
    <>
      <div className="no-print mb-4 flex flex-wrap justify-end gap-2">
        <Button variant="secondary" icon={Download} onClick={exportCsv}>
          Export CSV
        </Button>
        <Button icon={Printer} onClick={() => window.print()}>
          Print / save as PDF
        </Button>
      </div>

      <article className="print-area surface p-6 sm:p-10">
        <header className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row">
          <div>
            <p className="eyebrow">Teacher statement</p>
            <h2 className="mt-2 text-2xl font-bold text-brand-600">{data.teacher.name}</h2>
            <p className="text-sm text-slate-500">{data.teacher.email}</p>
          </div>
          <div className="text-sm text-slate-600 sm:text-right">
            <p className="font-semibold text-slate-900">{rangeText(data.range.from, data.range.to)}</p>
            <p>Share: {data.sharePercent}% (some subjects may differ)</p>
            <p>Printed {dayLabel(today())}</p>
          </div>
        </header>

        <dl className="grid grid-cols-2 gap-4 border-b border-slate-200 py-6 sm:grid-cols-4">
          <Figure label="Opening balance" value={data.openingCents} />
          <Figure label="Earned" value={data.earnedCents} />
          <Figure label="Paid out" value={data.paidCents} />
          <Figure label="Closing balance (due)" value={data.closingCents} strong />
        </dl>

        {data.lines.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">Nothing earned or paid in this period.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="mt-4 w-full min-w-[36rem] text-left text-sm">
              <thead className="text-xs uppercase tracking-[0.06em] text-slate-500">
                <tr className="border-b border-slate-200 [&_th]:py-2 [&_th]:pr-3">
                  <th>Date</th>
                  <th>Details</th>
                  <th className="text-right">Earned</th>
                  <th className="text-right">Paid</th>
                  <th className="text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="[&_td]:py-2 [&_td]:pr-3">
                <tr className="border-b border-slate-100 text-slate-500">
                  <td className="whitespace-nowrap">{data.range.from ? dayLabel(data.range.from) : ''}</td>
                  <td>Opening balance</td>
                  <td />
                  <td />
                  <td className="text-right tabular-nums">{rs(data.openingCents)}</td>
                </tr>
                {data.lines.map((l, i) => (
                  <tr key={i} className="break-inside-avoid border-b border-slate-100">
                    <td className="whitespace-nowrap text-slate-600">{dayLabel(l.date)}</td>
                    <td className="text-slate-900">{l.description}</td>
                    <td className="text-right tabular-nums">{l.kind === 'earning' ? rs(l.amountCents) : ''}</td>
                    <td className="text-right tabular-nums">{l.kind === 'payout' ? rs(-l.amountCents) : ''}</td>
                    <td className="text-right tabular-nums text-slate-900">{rs(l.balanceCents)}</td>
                  </tr>
                ))}
                <tr className="font-semibold text-slate-900">
                  <td />
                  <td>Closing balance</td>
                  <td className="text-right tabular-nums">{rs(data.earnedCents)}</td>
                  <td className="text-right tabular-nums">{rs(data.paidCents)}</td>
                  <td className="text-right tabular-nums">{rs(data.closingCents)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-6 text-xs text-slate-500">
          Earnings are the teacher’s share of approved payments, fixed at approval. A negative paid amount is a correction to an earlier
          payout.
        </p>
      </article>
    </>
  );
}

function Figure({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className={cn('mt-1 text-lg tabular-nums', strong ? 'font-bold text-brand-600' : 'font-semibold text-slate-900')}>{rs(value)}</dd>
    </div>
  );
}

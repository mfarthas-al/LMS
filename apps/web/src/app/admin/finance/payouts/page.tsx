'use client';

import { PAYOUT_METHOD_LABEL, type Paginated, type PayoutRow } from '@lms/shared';
import { HandCoins, Plus, Undo2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Dropdown } from '@/components/Dropdown';
import { Alert, Badge, Button, EmptyState, PageHeader, Pagination, Skeleton, Table, tableHeadClass, tableRowClass, Toolbar } from '@/components/ui';
import { AdjustmentDialog, PayoutDialog, type TeacherOption } from '@/features/finance/admin';
import { dayLabel, rs } from '@/features/finance/shared';
import { financeApi } from '@/lib/api';
import { apiErrors } from '@/lib/forms';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 25;

/** Super admin: every payout to teachers. Entries are never edited; mistakes get a correcting entry. */
export default function Page() {
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [teacherId, setTeacherId] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paginated<PayoutRow> | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [recording, setRecording] = useState(false);
  const [adjusting, setAdjusting] = useState<PayoutRow | null>(null);

  const loadTeachers = useCallback(() => {
    financeApi.overview({}).then(
      (o) => setTeachers(o.teachers.map((t) => ({ id: t.teacherId, name: t.name, dueCents: t.dueCents }))),
      () => setTeachers([]),
    );
  }, []);
  useEffect(loadTeachers, [loadTeachers]);

  const load = useCallback(() => {
    setError('');
    financeApi
      .payouts({ teacherId: teacherId || undefined, page, pageSize: PAGE_SIZE })
      .then(setData, (err) => setError(apiErrors(err).message));
  }, [teacherId, page]);
  useEffect(load, [load]);

  function saved(p: PayoutRow, what: string) {
    setRecording(false);
    setAdjusting(null);
    setNotice(`${what}: ${rs(p.amountCents)} for ${p.teacher.name}.`);
    load();
    loadTeachers();
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const selected = teachers.find((t) => t.id === teacherId);

  return (
    <>
      <PageHeader
        title="Teacher payouts"
        description="Money sent to teachers. Saved payouts can’t be edited or deleted; use Correct to fix a mistake."
        actions={
          <Button icon={Plus} onClick={() => setRecording(true)}>
            Record payout
          </Button>
        }
      />
      <Toolbar>
        <Dropdown
          label="Teacher"
          hideLabel
          className="sm:w-72"
          value={teacherId}
          onChange={(v) => {
            setTeacherId(v);
            setPage(1);
          }}
          options={[{ value: '', label: 'All teachers' }, ...teachers.map((t) => ({ value: t.id, label: t.name }))]}
        />
        {selected && (
          <p className="px-3 text-sm text-slate-600">
            Due now: <span className="font-semibold text-slate-900">{rs(selected.dueCents ?? 0)}</span>
          </p>
        )}
      </Toolbar>
      <Alert>{error}</Alert>
      <Alert kind="success">{notice}</Alert>

      {!data && !error && (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-14 rounded-2xl" />
          ))}
        </div>
      )}

      {data?.items.length === 0 && (
        <EmptyState icon={HandCoins} title="No payouts yet" description="Record a payout when you send money to a teacher." />
      )}

      {data && data.items.length > 0 && (
        <>
          <Table tableClassName="min-w-[50rem]">
            <thead className={tableHeadClass}>
              <tr>
                <th>Paid on</th>
                <th>Teacher</th>
                <th>Method</th>
                <th className="text-right">Amount</th>
                <th>Details</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.items.map((p) => (
                <tr key={p.id} className={tableRowClass}>
                  <td className="whitespace-nowrap text-slate-600">{dayLabel(p.paidOn)}</td>
                  <td className="font-semibold text-slate-900">{p.teacher.name}</td>
                  <td>
                    <Badge tone={p.method === 'ADJUSTMENT' ? 'amber' : 'slate'}>{PAYOUT_METHOD_LABEL[p.method]}</Badge>
                  </td>
                  <td className={cn('text-right font-semibold tabular-nums', p.amountCents < 0 ? 'text-red-700' : 'text-slate-900')}>
                    {rs(p.amountCents)}
                  </td>
                  <td className="max-w-xs text-slate-600">
                    {[p.reference, p.note].filter(Boolean).join(' · ') || '—'}
                    <p className="text-xs text-slate-400">by {p.createdBy.name}</p>
                  </td>
                  <td className="text-right">
                    {p.method !== 'ADJUSTMENT' && (
                      <Button size="sm" variant="ghost" icon={Undo2} onClick={() => setAdjusting(p)}>
                        Correct
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <div className="mt-4">
            <Pagination page={page} pages={pages} total={data.total} noun="payouts" onChange={setPage} />
          </div>
        </>
      )}

      {recording && (
        <PayoutDialog
          teachers={teachers}
          teacherId={teacherId || undefined}
          onClose={() => setRecording(false)}
          onSaved={(p) => saved(p, 'Payout recorded')}
        />
      )}
      {adjusting && <AdjustmentDialog payout={adjusting} onClose={() => setAdjusting(null)} onSaved={(p) => saved(p, 'Correction saved')} />}
    </>
  );
}

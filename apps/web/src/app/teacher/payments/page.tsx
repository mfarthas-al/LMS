'use client';

import { TEACHER_PAYMENT_FILTERS, type CourseSummary, type TeacherPaymentList, type TeacherPaymentsQuery } from '@lms/shared';
import { Download, Receipt, SearchX } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Dropdown } from '@/components/Dropdown';
import {
  Alert,
  Button,
  EmptyState,
  PageHeader,
  Pagination,
  SearchInput,
  Segmented,
  Skeleton,
  Table,
  tableHeadClass,
  tableRowClass,
  Toolbar,
} from '@/components/ui';
import { csvRupees, downloadCsv, RangePicker, rangeDays, rs, today, type Range } from '@/features/finance/shared';
import { formatDate, PaymentStatusBadge } from '@/features/payments/components/shared';
import { coursesApi, financeApi } from '@/lib/api';
import { apiErrors } from '@/lib/forms';

const PAGE_SIZE = 25;
type Status = TeacherPaymentsQuery['status'];
const STATUS_LABEL: Record<Status, string> = { all: 'All', approved: 'Approved', in_review: 'In review', rejected: 'Rejected' };

export default function Page() {
  return (
    <Suspense>
      <Payments />
    </Suspense>
  );
}

/** Payments for the teacher's own subjects (no slips, no other teachers' subjects). */
function Payments() {
  const params = useSearchParams();
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [courseId, setCourseId] = useState(params.get('courseId') ?? '');
  const [status, setStatus] = useState<Status>('all');
  const [range, setRange] = useState<Range>({ preset: 'all' });
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<TeacherPaymentList | null>(null);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  const days = rangeDays(range);

  useEffect(() => {
    coursesApi.list({ pageSize: 100 }).then((d) => setCourses(d.items), () => setCourses([]));
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const filters = { status, courseId: courseId || undefined, search: query || undefined, ...days };

  useEffect(() => {
    let cancelled = false;
    setError('');
    financeApi
      .teacherPayments({ ...filters, page, pageSize: PAGE_SIZE })
      .then((d) => !cancelled && setData(d))
      .catch((err) => !cancelled && setError(apiErrors(err).message));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, courseId, query, days.from, days.to, page]);

  async function exportCsv() {
    setExporting(true);
    try {
      const rows = [];
      for (let p = 1; ; p++) {
        const d = await financeApi.teacherPayments({ ...filters, page: p, pageSize: 1000 });
        rows.push(...d.items);
        if (p * 1000 >= d.total) break;
      }
      downloadCsv(
        `my-payments-${today()}.csv`,
        ['Submitted', 'Approved', 'Student', 'Subject', 'Unit', 'Amount (Rs)', 'Status', 'Share %', 'Your share (Rs)', 'Reference'],
        rows.map((r) => [
          r.submittedAt.slice(0, 10),
          r.approvedAt?.slice(0, 10),
          r.student.name,
          r.course.title,
          r.unit ? `Unit ${r.unit.number}: ${r.unit.title}` : 'All units',
          csvRupees(r.amountCents),
          r.status === 'SUCCESS' ? 'Approved' : r.status === 'PENDING_REVIEW' ? 'In review' : r.status === 'REJECTED' ? 'Rejected' : r.status,
          r.sharePercent,
          csvRupees(r.shareCents),
          r.reference,
        ]),
      );
    } catch (err) {
      setError(apiErrors(err).message);
    } finally {
      setExporting(false);
    }
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const filtered = !!(courseId || query || status !== 'all' || range.preset !== 'all');

  return (
    <>
      <PageHeader
        title="Payments"
        description="Payments students made for your subjects. Only approved payments count towards your earnings."
        actions={
          <Button variant="secondary" icon={Download} onClick={exportCsv} loading={exporting} disabled={!data?.total}>
            Export CSV
          </Button>
        }
      />

      {data && (
        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Summary label="Approved" value={rs(data.summary.approvedCents)} />
          <Summary label="Your share" value={rs(data.summary.earnedCents)} strong />
          <Summary label="In review" value={rs(data.summary.inReviewCents)} />
          <Summary label="Rejected" value={`${data.summary.rejectedCount}`} />
        </div>
      )}

      <Toolbar>
        <SearchInput value={search} onChange={setSearch} placeholder="Search student or reference" />
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Dropdown
            label="Subject"
            hideLabel
            className="sm:w-64"
            value={courseId}
            onChange={(v) => {
              setCourseId(v);
              setPage(1);
            }}
            options={[{ value: '', label: 'All my subjects' }, ...courses.map((c) => ({ value: c.id, label: c.title }))]}
          />
          <RangePicker
            value={range}
            onChange={(r) => {
              setRange(r);
              setPage(1);
            }}
          />
        </div>
      </Toolbar>
      <Segmented
        label="Status"
        className="mb-5 w-fit"
        value={status}
        onChange={(s) => {
          setStatus(s);
          setPage(1);
        }}
        options={TEACHER_PAYMENT_FILTERS.map((s) => ({ value: s, label: STATUS_LABEL[s] }))}
      />

      <Alert>{error}</Alert>

      {!data && !error && (
        <div className="space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-14 rounded-2xl" />
          ))}
        </div>
      )}

      {data?.items.length === 0 &&
        (filtered ? (
          <EmptyState icon={SearchX} title="No payments match" description="Try another subject, period or status." />
        ) : (
          <EmptyState icon={Receipt} title="No payments yet" description="Payments appear here when students pay for your subjects." />
        ))}

      {data && data.items.length > 0 && (
        <>
          <Table tableClassName="min-w-[52rem]">
            <thead className={tableHeadClass}>
              <tr>
                <th>Date</th>
                <th>Student</th>
                <th>Subject</th>
                <th className="text-right">Amount</th>
                <th>Status</th>
                <th className="text-right">Your share</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((p) => (
                <tr key={p.id} className={tableRowClass}>
                  <td className="whitespace-nowrap text-slate-600">{formatDate(p.approvedAt ?? p.submittedAt)}</td>
                  <td className="font-semibold text-slate-900">{p.student.name}</td>
                  <td>
                    <p className="text-slate-900">{p.course.title}</p>
                    <p className="text-xs text-slate-500">{p.unit ? `Unit ${p.unit.number}: ${p.unit.title}` : 'All units'}</p>
                  </td>
                  <td className="text-right tabular-nums">{rs(p.amountCents)}</td>
                  <td>
                    <PaymentStatusBadge status={p.status} />
                  </td>
                  <td className="text-right tabular-nums">
                    {p.shareCents !== null ? (
                      <>
                        <span className="font-semibold text-slate-900">{rs(p.shareCents)}</span>
                        <span className="block text-xs text-slate-500">{p.sharePercent}%</span>
                      </>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <div className="mt-4">
            <Pagination page={page} pages={pages} total={data.total} noun="payments" onChange={setPage} />
          </div>
        </>
      )}
    </>
  );
}

function Summary({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="rounded-2xl bg-white p-4 ring-1 ring-black/[0.05]">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={strong ? 'mt-1 text-xl font-bold tabular-nums text-brand-600' : 'mt-1 text-xl font-semibold tabular-nums text-slate-900'}>
        {value}
      </p>
    </div>
  );
}

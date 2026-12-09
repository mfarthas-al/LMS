'use client';

import { formatLkr, paymentRejectSchema, type AdminPaymentRow, type Paginated, type PaymentStatus } from '@lms/shared';
import { Check, ChevronDown, CircleCheck, Receipt, SearchX, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Avatar,
  Button,
  EmptyState,
  Field,
  PageHeader,
  Pagination,
  SearchInput,
  Segmented,
  Skeleton,
  Toolbar,
} from '@/components/ui';
import { formatDate, PaymentStatusBadge, SlipViewer } from '@/features/payments/components/shared';
import { enrollApi } from '@/lib/api';
import { apiErrors, validate } from '@/lib/forms';
import { cn } from '@/lib/utils';

const TABS: { value: PaymentStatus | ''; label: string }[] = [
  { value: 'PENDING_REVIEW', label: 'To review' },
  { value: 'SUCCESS', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: '', label: 'All' },
];
const PAGE_SIZE = 20;

/** Bank-slip review queue. Approving unlocks the course for the student immediately. */
export default function Page() {
  const [status, setStatus] = useState<PaymentStatus | ''>('PENDING_REVIEW');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paginated<AdminPaymentRow> | null>(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(() => {
    setError('');
    enrollApi.admin
      .payments({ status: status || undefined, search: query || undefined, page, pageSize: PAGE_SIZE })
      .then(setData, (err) => setError(apiErrors(err).message));
  }, [status, query, page]);
  useEffect(load, [load]);

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <>
      <PageHeader title="Payments" description="Check each bank slip against the subject price, then approve or reject." />

      <Toolbar>
        <Segmented
          label="Payment status"
          value={status}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
            setOpen(null);
          }}
          options={TABS}
        />
        <SearchInput
          label="Search payments"
          value={search}
          onChange={setSearch}
          placeholder="Student, email, subject or reference"
        />
      </Toolbar>

      <div className="space-y-5">
        <Alert>{error}</Alert>
        {!data && !error && (
          <div className="space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-[4.5rem] rounded-2xl" />
            ))}
          </div>
        )}
        {data?.items.length === 0 &&
          (query ? (
            <EmptyState icon={SearchX} title="No payments match" description="Try a different name, email, subject or reference." />
          ) : status === 'PENDING_REVIEW' ? (
            <EmptyState icon={CircleCheck} title="All caught up" description="No bank slips are waiting for review." />
          ) : (
            <EmptyState icon={Receipt} title="No payments" description="Payments with this status will appear here." />
          ))}

        {data && data.items.length > 0 && (
          <ul className="divide-y divide-slate-200/70 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
            {data.items.map((p) => (
              <PaymentRow
                key={p.id}
                payment={p}
                open={open === p.id}
                onToggle={() => setOpen(open === p.id ? null : p.id)}
                onReviewed={() => {
                  setOpen(null);
                  load();
                }}
              />
            ))}
          </ul>
        )}

        {data && <Pagination page={page} pages={pages} onChange={setPage} total={data.total} noun="payments" />}
      </div>
    </>
  );
}

function PaymentRow({
  payment: p,
  open,
  onToggle,
  onReviewed,
}: {
  payment: AdminPaymentRow;
  open: boolean;
  onToggle: () => void;
  onReviewed: () => void;
}) {
  const [busy, setBusy] = useState<'approve' | 'reject' | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string>();
  const [error, setError] = useState('');
  const mismatch = p.slipAmountCents !== null && p.slipAmountCents !== p.amountCents;

  async function approve() {
    if (!confirm(`Approve ${formatLkr(p.amountCents)} from ${p.student.name}? They get access to “${p.course.title}${p.unit ? ` · Unit ${p.unit.number} (${p.unit.title})` : ' · all units'}” immediately.`)) return;
    setBusy('approve');
    setError('');
    try {
      await enrollApi.admin.approve(p.id);
      onReviewed();
    } catch (err) {
      setError(apiErrors(err).message);
      setBusy(null);
    }
  }

  async function reject() {
    const { data, errors } = validate(paymentRejectSchema, { reason });
    setReasonError(errors.reason);
    if (!data) return;
    setBusy('reject');
    setError('');
    try {
      await enrollApi.admin.reject(p.id, data.reason);
      onReviewed();
    } catch (err) {
      setError(apiErrors(err).message);
      setBusy(null);
    }
  }

  return (
    <li className={cn(open && 'bg-slate-50/40')}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-4 py-4 text-left transition hover:bg-slate-50/70 focus-visible:bg-slate-50 focus-visible:outline-none sm:gap-4 sm:px-5"
      >
        <Avatar name={p.student.name} className="hidden sm:inline-flex" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-slate-900">{p.student.name}</p>
          <p className="truncate text-xs text-slate-500">{p.student.email}</p>
          <p className="mt-1 truncate text-sm text-slate-700 md:hidden">
            {p.course.title} · {p.unit ? `Unit ${p.unit.number} · ${p.unit.title}` : 'All units'}
          </p>
        </div>
        <div className="hidden min-w-0 flex-1 md:block">
          <p className="truncate text-sm text-slate-700">{p.course.title}</p>
          <p className="truncate text-xs text-slate-500">{p.unit ? `Unit ${p.unit.number} · ${p.unit.title}` : 'All units'}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1 text-right">
          <span className={cn('text-sm font-semibold tabular-nums', mismatch && 'text-red-600')}>
            {formatLkr(p.slipAmountCents ?? p.amountCents)}
          </span>
          <span className="text-xs text-slate-500">{formatDate(p.createdAt)}</span>
        </div>
        <div className="hidden shrink-0 sm:block sm:w-28 sm:text-right">
          <PaymentStatusBadge status={p.status} />
        </div>
        <ChevronDown className={cn('h-4 w-4 shrink-0 text-slate-400 transition', open && 'rotate-180')} aria-hidden />
      </button>

      {open && (
        <div className="grid gap-6 border-t border-slate-200/70 px-4 py-5 sm:px-5 md:grid-cols-[minmax(0,1fr)_19rem]">
          <SlipViewer paymentId={p.id} mimeType={p.slipMimeType} />
          <div className="space-y-4">
            <div className="sm:hidden">
              <PaymentStatusBadge status={p.status} />
            </div>
            <dl className="divide-y divide-slate-200/70 rounded-xl border border-slate-200 bg-white text-sm">
              <Detail label="Subject price" value={<span className="font-semibold">{formatLkr(p.amountCents)}</span>} />
              <Detail
                label="Slip amount"
                value={
                  <span className={cn('font-semibold', mismatch && 'text-red-600')}>
                    {p.slipAmountCents !== null ? formatLkr(p.slipAmountCents) : '—'}
                  </span>
                }
              />
              <Detail label="Reference" value={<span className="break-all">{p.slipReference ?? '—'}</span>} />
              <Detail label="Paid on" value={formatDate(p.paidAt)} />
              {p.reviewedBy && <Detail label="Reviewed by" value={`${p.reviewedBy.name}, ${formatDate(p.reviewedAt)}`} />}
              {p.rejectReason && <Detail label="Reason" value={p.rejectReason} />}
            </dl>
            {mismatch && <Alert kind="warning">The amount on the slip doesn’t match the subject price.</Alert>}
            <Alert>{error}</Alert>

            {p.status === 'PENDING_REVIEW' &&
              (rejecting ? (
                <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
                  <Field
                    label="Reason (the student sees this)"
                    placeholder="e.g. Amount doesn’t match, slip unreadable"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    error={reasonError}
                    autoFocus
                  />
                  <div className="flex gap-2">
                    <Button type="button" variant="danger" loading={busy === 'reject'} onClick={reject}>
                      Reject slip
                    </Button>
                    <Button type="button" variant="secondary" onClick={() => setRejecting(false)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-2">
                  <Button type="button" icon={Check} loading={busy === 'approve'} disabled={!!busy} onClick={approve} className="flex-1 sm:flex-none">
                    Approve
                  </Button>
                  <Button type="button" variant="secondary" icon={X} disabled={!!busy} onClick={() => setRejecting(true)} className="flex-1 sm:flex-none">
                    Reject
                  </Button>
                </div>
              ))}
          </div>
        </div>
      )}
    </li>
  );
}

function Detail({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 px-3.5 py-2.5">
      <dt className="shrink-0 text-slate-500">{label}</dt>
      <dd className="min-w-0 text-right text-slate-900">{value}</dd>
    </div>
  );
}

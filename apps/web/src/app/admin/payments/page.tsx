'use client';

import { formatLkr, paymentRejectSchema, type AdminPaymentRow, type Paginated, type PaymentStatus } from '@lms/shared';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Field } from '@/components/ui';
import { formatDate, PaymentStatusBadge, SlipViewer } from '@/features/payments/components/shared';
import { enrollApi } from '@/lib/api';
import { apiErrors, validate } from '@/lib/forms';
import { cn } from '@/lib/utils';

const TABS: { status: PaymentStatus | ''; label: string }[] = [
  { status: 'PENDING_REVIEW', label: 'To review' },
  { status: 'SUCCESS', label: 'Approved' },
  { status: 'REJECTED', label: 'Rejected' },
  { status: '', label: 'All' },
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
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Payments</h1>
        <p className="mt-1 text-sm text-slate-600">Check each bank slip against the course price, then approve or reject.</p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1">
          {TABS.map((t) => (
            <button
              key={t.label}
              type="button"
              onClick={() => {
                setStatus(t.status);
                setPage(1);
                setOpen(null);
              }}
              className={cn(
                'whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition',
                status === t.status ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900',
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <Field
          label="Search"
          placeholder="Student, email, course or reference"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="sm:w-72"
        />
      </div>

      <Alert>{error}</Alert>
      {!data && !error && <p className="py-10 text-center text-sm text-slate-500">Loading…</p>}
      {data?.items.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-600">
          {status === 'PENDING_REVIEW' ? 'Nothing to review. 🎉' : 'No payments.'}
        </div>
      )}

      <ul className="space-y-3">
        {data?.items.map((p) => (
          <PaymentCard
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

      {data && data.total > data.pageSize && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-slate-500">
            Page {page} of {pages} · {data.total} payments
          </span>
          <div className="flex gap-2">
            <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((x) => x - 1)}>
              Previous
            </Button>
            <Button variant="secondary" disabled={page >= pages} onClick={() => setPage((x) => x + 1)}>
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function PaymentCard({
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
    if (!confirm(`Approve ${formatLkr(p.amountCents)} from ${p.student.name}? They get access to “${p.course.title}” immediately.`)) return;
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
    <li className="rounded-2xl border border-slate-200 bg-white">
      <button type="button" onClick={onToggle} className="flex w-full flex-wrap items-start justify-between gap-3 p-5 text-left">
        <div className="min-w-0">
          <p className="font-semibold text-slate-900">{p.student.name}</p>
          <p className="text-sm text-slate-500">{p.student.email}</p>
          <p className="mt-1 text-sm text-slate-700">{p.course.title}</p>
        </div>
        <div className="flex flex-col items-end gap-1 text-right">
          <PaymentStatusBadge status={p.status} />
          <p className="text-sm font-semibold">{formatLkr(p.slipAmountCents ?? p.amountCents)}</p>
          <p className="text-xs text-slate-400">Submitted {formatDate(p.createdAt)}</p>
        </div>
      </button>

      {open && (
        <div className="grid gap-6 border-t border-slate-100 p-5 md:grid-cols-[1fr_18rem]">
          <SlipViewer paymentId={p.id} mimeType={p.slipMimeType} />
          <div className="space-y-4">
            <dl className="grid grid-cols-[7rem_1fr] gap-y-1.5 text-sm">
              <dt className="text-slate-500">Course price</dt>
              <dd className="font-semibold">{formatLkr(p.amountCents)}</dd>
              <dt className="text-slate-500">Slip amount</dt>
              <dd className={cn('font-semibold', mismatch && 'text-red-600')}>
                {p.slipAmountCents !== null ? formatLkr(p.slipAmountCents) : '—'}
              </dd>
              <dt className="text-slate-500">Reference</dt>
              <dd className="break-all">{p.slipReference ?? '—'}</dd>
              <dt className="text-slate-500">Paid on</dt>
              <dd>{formatDate(p.paidAt)}</dd>
              {p.reviewedBy && (
                <>
                  <dt className="text-slate-500">Reviewed by</dt>
                  <dd>
                    {p.reviewedBy.name}, {formatDate(p.reviewedAt)}
                  </dd>
                </>
              )}
              {p.rejectReason && (
                <>
                  <dt className="text-slate-500">Reason</dt>
                  <dd>{p.rejectReason}</dd>
                </>
              )}
            </dl>
            {mismatch && <Alert>The amount on the slip doesn’t match the course price.</Alert>}
            <Alert>{error}</Alert>

            {p.status === 'PENDING_REVIEW' &&
              (rejecting ? (
                <div className="space-y-3">
                  <Field
                    label="Reason (the student sees this)"
                    placeholder="e.g. Amount doesn’t match, slip unreadable"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    error={reasonError}
                    autoFocus
                  />
                  <div className="flex gap-2">
                    <Button variant="danger" loading={busy === 'reject'} onClick={reject}>
                      Reject slip
                    </Button>
                    <Button variant="secondary" onClick={() => setRejecting(false)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-2">
                  <Button loading={busy === 'approve'} disabled={!!busy} onClick={approve}>
                    Approve
                  </Button>
                  <Button variant="secondary" disabled={!!busy} onClick={() => setRejecting(true)}>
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

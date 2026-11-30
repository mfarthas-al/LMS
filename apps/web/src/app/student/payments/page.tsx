'use client';

import { formatLkr, type StudentPayment } from '@lms/shared';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Alert, Button } from '@/components/ui';
import { formatDate, PaymentStatusBadge, SlipViewer } from '@/features/payments/components/shared';
import { enrollApi } from '@/lib/api';
import { apiErrors } from '@/lib/forms';

function Payments() {
  const params = useSearchParams();
  const [items, setItems] = useState<StudentPayment[] | null>(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    enrollApi.myPayments().then(setItems, (err) => setError(apiErrors(err).message));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Payments</h1>
        <p className="mt-1 text-sm text-slate-600">Bank slips you’ve submitted and their status.</p>
      </div>
      {params.get('submitted') && (
        <Alert kind="success">Slip submitted. You’ll get access to the course as soon as an admin approves it.</Alert>
      )}
      <Alert>{error}</Alert>
      {!items && !error && <p className="py-10 text-center text-sm text-slate-500">Loading…</p>}
      {items?.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-600">
          No payments yet.
        </div>
      )}
      <ul className="space-y-3">
        {items?.map((p) => (
          <li key={p.id} className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <Link href={`/student/courses/${p.course.id}`} className="font-semibold text-slate-900 hover:text-indigo-700">
                  {p.course.title}
                </Link>
                <p className="mt-0.5 text-sm text-slate-500">
                  {formatLkr(p.slipAmountCents ?? p.amountCents)} · paid {formatDate(p.paidAt)} · ref {p.slipReference ?? '—'}
                </p>
                <p className="text-xs text-slate-400">Submitted {formatDate(p.createdAt)}</p>
              </div>
              <PaymentStatusBadge status={p.status} />
            </div>
            {p.status === 'REJECTED' && (
              <div className="mt-3">
                <Alert>
                  Rejected{p.rejectReason ? `: ${p.rejectReason}` : ''}.{' '}
                  <Link href={`/student/checkout/${p.course.id}`} className="font-medium underline">
                    Upload a new slip
                  </Link>
                </Alert>
              </div>
            )}
            {p.status === 'SUCCESS' && (
              <p className="mt-3 text-sm text-emerald-700">
                Approved — the course is in{' '}
                <Link href="/student/my-courses" className="font-medium underline">
                  My courses
                </Link>
                .
              </p>
            )}
            <div className="mt-3">
              <Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => setOpen(open === p.id ? null : p.id)}>
                {open === p.id ? 'Hide slip' : 'View slip'}
              </Button>
              {open === p.id && (
                <div className="mt-2 max-w-lg">
                  <SlipViewer paymentId={p.id} mimeType={p.slipMimeType} />
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Payments />
    </Suspense>
  );
}

'use client';

import { formatLkr, type StudentPayment } from '@lms/shared';
import { Eye, EyeOff, Receipt } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Alert, Button, buttonClass, EmptyState, PageHeader, Skeleton } from '@/components/ui';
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
    <>
      <PageHeader title="Payments" description="Bank slips you’ve submitted and where each one stands." />
      <div className="space-y-5">
        {params.get('submitted') && (
          <Alert kind="success">Slip submitted. You’ll get access to the subject as soon as an admin approves it.</Alert>
        )}
        <Alert>{error}</Alert>
        {!items && !error && (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-28 rounded-2xl" />
            ))}
          </div>
        )}
        {items?.length === 0 && (
          <EmptyState
            icon={Receipt}
            title="No payments yet"
            description="When you pay for a subject by bank slip, you can follow its review here."
            action={
              <Link href="/student/courses" className={buttonClass('primary')}>
                Browse subjects
              </Link>
            }
          />
        )}
        {items && items.length > 0 && (
          <ul className="divide-y divide-slate-200/70 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
            {items.map((p) => (
              <li key={p.id} className="p-5 sm:px-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <Link
                      href={`/student/courses/${p.course.id}`}
                      className="text-[15px] font-semibold text-slate-900 transition hover:text-brand-700"
                    >
                      {p.course.title}
                    </Link>
                    <p className="text-sm text-slate-600">{p.unit ? `Unit ${p.unit.number} · ${p.unit.title}` : 'All units'}</p>
                    <dl className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:flex sm:flex-wrap">
                      <Meta label="Amount" value={formatLkr(p.slipAmountCents ?? p.amountCents)} />
                      <Meta label="Paid" value={formatDate(p.paidAt)} />
                      <Meta label="Reference" value={p.slipReference ?? '—'} />
                      <Meta label="Submitted" value={formatDate(p.createdAt)} />
                    </dl>
                  </div>
                  <div className="shrink-0">
                    <PaymentStatusBadge status={p.status} />
                  </div>
                </div>

                {p.status === 'REJECTED' && (
                  <div className="mt-4">
                    <Alert kind="warning">
                      Rejected{p.rejectReason ? `: ${p.rejectReason}` : ''}.{' '}
                      <Link href={`/student/checkout/${p.course.id}${p.unit ? `?unit=${p.unit.id}` : ''}`} className="font-semibold underline underline-offset-2">
                        Upload a new slip
                      </Link>
                    </Alert>
                  </div>
                )}
                {p.status === 'SUCCESS' && (
                  <p className="mt-3 text-sm text-emerald-700">
                    Approved — the course is in{' '}
                    <Link href="/student/my-courses" className="font-semibold underline underline-offset-2">
                      My subjects
                    </Link>
                    .
                  </p>
                )}

                <div className="mt-3">
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={open === p.id ? EyeOff : Eye}
                    className="-ml-3"
                    onClick={() => setOpen(open === p.id ? null : p.id)}
                  >
                    {open === p.id ? 'Hide slip' : 'View slip'}
                  </Button>
                  {open === p.id && (
                    <div className="mt-3 max-w-lg">
                      <SlipViewer paymentId={p.id} mimeType={p.slipMimeType} />
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="sr-only">{label}</dt>
      <dd className="truncate text-slate-500">
        <span className="text-slate-400 sm:hidden">{label}: </span>
        <span className="hidden text-slate-400 sm:inline">{label} </span>
        <span className="font-medium text-slate-700">{value}</span>
      </dd>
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

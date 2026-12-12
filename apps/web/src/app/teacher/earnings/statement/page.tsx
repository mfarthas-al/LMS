'use client';

import type { TeacherStatement } from '@lms/shared';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Alert, PageHeader, Skeleton } from '@/components/ui';
import { StatementSheet } from '@/features/finance/Statement';
import { RangePicker, rangeDays, type Range } from '@/features/finance/shared';
import { financeApi } from '@/lib/api';
import { apiErrors } from '@/lib/forms';

export default function Page() {
  return (
    <Suspense>
      <MyStatement />
    </Suspense>
  );
}

function MyStatement() {
  const params = useSearchParams();
  const [range, setRange] = useState<Range>(() => {
    const from = params.get('from') ?? undefined;
    const to = params.get('to') ?? undefined;
    return from || to ? { preset: 'custom', from, to } : { preset: 'this_month' };
  });
  const [data, setData] = useState<TeacherStatement | null>(null);
  const [error, setError] = useState('');
  const days = rangeDays(range);

  useEffect(() => {
    let cancelled = false;
    setError('');
    financeApi
      .myStatement(days)
      .then((d) => !cancelled && setData(d))
      .catch((err) => !cancelled && setError(apiErrors(err).message));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days.from, days.to]);

  return (
    <>
      <div className="no-print">
        <PageHeader
          title="Statement"
          description="Your earnings and payouts for a period, with the balance due to you."
          back={
            <Link href="/teacher/earnings" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-brand-600">
              <ArrowLeft className="h-4 w-4" aria-hidden /> Earnings
            </Link>
          }
        />
        <RangePicker value={range} onChange={setRange} className="mb-6" />
        <Alert>{error}</Alert>
      </div>
      {!data && !error && <Skeleton className="h-96 rounded-3xl" />}
      {data && <StatementSheet data={data} />}
    </>
  );
}

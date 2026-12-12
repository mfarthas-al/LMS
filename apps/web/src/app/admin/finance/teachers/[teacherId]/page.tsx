'use client';

import type { TeacherStatement } from '@lms/shared';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Alert, PageHeader, Skeleton } from '@/components/ui';
import { StatementSheet } from '@/features/finance/Statement';
import { RangePicker, rangeDays, type Range } from '@/features/finance/shared';
import { financeApi } from '@/lib/api';
import { apiErrors } from '@/lib/forms';

/** Super admin: one teacher's printable statement. */
export default function Page() {
  const { teacherId } = useParams<{ teacherId: string }>();
  const [range, setRange] = useState<Range>({ preset: 'this_month' });
  const [data, setData] = useState<TeacherStatement | null>(null);
  const [error, setError] = useState('');
  const days = rangeDays(range);

  useEffect(() => {
    let cancelled = false;
    setError('');
    financeApi
      .teacherStatement(teacherId, days)
      .then((d) => !cancelled && setData(d))
      .catch((err) => !cancelled && setError(apiErrors(err).message));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teacherId, days.from, days.to]);

  return (
    <>
      <div className="no-print">
        <PageHeader
          title={data ? `${data.teacher.name}` : 'Statement'}
          description="Earnings and payouts for the period, with the balance due."
          back={
            <Link href="/admin/finance" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-brand-600">
              <ArrowLeft className="h-4 w-4" aria-hidden /> Finance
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

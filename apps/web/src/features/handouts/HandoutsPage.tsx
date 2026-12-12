'use client';

import type { HandoutRequestRow, HandoutStatus, Paginated } from '@lms/shared';
import { Check, Copy, Phone, Printer } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { Alert, Badge, Button, EmptyState, PageHeader, Pagination, Segmented, Skeleton } from '@/components/ui';
import { enrollApi } from '@/lib/api';
import { apiErrors } from '@/lib/forms';

const PAGE_SIZE = 50;
const day = (iso: string) => new Date(iso).toLocaleDateString('en-LK', { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * Printed handouts students asked for. Admins see every request, teachers those for their own
 * subjects. Oldest waiting first; "Print list" prints the addresses to stick on envelopes.
 */
export function HandoutsPage() {
  const { user } = useAuth();
  const [status, setStatus] = useState<HandoutStatus>('REQUESTED');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paginated<HandoutRequestRow> | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    setError('');
    enrollApi.handouts({ status, page, pageSize: PAGE_SIZE }).then(setData, (err) => setError(apiErrors(err).message));
  }, [status, page]);
  useEffect(load, [load]);

  async function posted(row: HandoutRequestRow) {
    setBusy(row.id);
    try {
      await enrollApi.markHandoutPosted(row.id);
      load();
    } catch (err) {
      setError(apiErrors(err).message);
    } finally {
      setBusy(null);
    }
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const admin = user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN';

  return (
    <>
      <PageHeader
        title="Handouts"
        description={
          admin
            ? 'Printed handouts students asked for. Post them, then mark them as posted so the student sees it.'
            : 'Printed handouts students asked for in your subjects. Post them, then mark them as posted.'
        }
        actions={
          status === 'REQUESTED' && data && data.items.length > 0 ? (
            <Button variant="secondary" icon={Printer} onClick={() => window.print()}>
              Print list
            </Button>
          ) : undefined
        }
      />
      <div className="space-y-5">
        <Segmented
          label="Show"
          value={status}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
          options={[
            { value: 'REQUESTED', label: 'To post' },
            { value: 'POSTED', label: 'Posted' },
          ]}
          className="print:hidden"
        />
        <Alert>{error}</Alert>
        {!data && !error && <Skeleton className="h-64 rounded-3xl" />}
        {data?.items.length === 0 && (
          <EmptyState
            icon={Printer}
            title={status === 'REQUESTED' ? 'Nothing to post' : 'Nothing posted yet'}
            description={
              status === 'REQUESTED'
                ? 'When a student asks for a unit’s printed handout, it shows up here with their address.'
                : 'Handouts you mark as posted appear here.'
            }
          />
        )}
        {data && data.items.length > 0 && (
          <ul className="grid gap-4 lg:grid-cols-2 print:block print:space-y-4">
            {data.items.map((r) => (
              <li key={r.id} className="surface break-inside-avoid p-5 print:rounded-none print:shadow-none print:ring-1 print:ring-black">
                <div className="flex flex-wrap items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-coral print:text-black">
                      {r.course.title}
                    </p>
                    <p className="mt-1 font-semibold text-slate-900">
                      Unit {r.unit.number} · {r.unit.title}
                    </p>
                  </div>
                  {r.status === 'POSTED' ? (
                    <Badge tone="green">Posted {r.postedAt ? day(r.postedAt) : ''}</Badge>
                  ) : (
                    <Badge tone="amber">Asked {day(r.requestedAt)}</Badge>
                  )}
                </div>
                <address className="mt-4 whitespace-pre-line rounded-2xl bg-[var(--sky)] px-4 py-3 text-[15px] not-italic leading-relaxed text-slate-800 print:bg-transparent print:px-0">
                  {r.address}
                </address>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-600">
                  {r.student.phone && (
                    <a href={`tel:${r.student.phone}`} className="inline-flex items-center gap-1.5 hover:text-brand-600">
                      <Phone className="h-3.5 w-3.5" aria-hidden />
                      {r.student.phone}
                    </a>
                  )}
                  <span className="truncate">{r.student.email}</span>
                  {r.postedBy && <span>Posted by {r.postedBy.name}</span>}
                </div>
                {r.status === 'REQUESTED' && (
                  <div className="mt-4 flex flex-wrap gap-2 print:hidden">
                    <Button size="sm" icon={Check} loading={busy === r.id} onClick={() => posted(r)}>
                      Mark as posted
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={Copy}
                      onClick={() => void navigator.clipboard?.writeText(r.address)}
                    >
                      Copy address
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        {data && data.total > data.pageSize && (
          <div className="print:hidden">
            <Pagination page={page} pages={pages} total={data.total} noun="requests" onChange={setPage} />
          </div>
        )}
      </div>
    </>
  );
}

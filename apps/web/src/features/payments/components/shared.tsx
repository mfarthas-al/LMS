'use client';

import type { PaymentStatus } from '@lms/shared';
import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui';
import { enrollApi } from '@/lib/api';
import { apiErrors } from '@/lib/forms';

const STATUS: Partial<Record<PaymentStatus, { label: string; tone: 'slate' | 'green' | 'amber' | 'red' }>> = {
  PENDING_REVIEW: { label: 'In review', tone: 'amber' },
  SUCCESS: { label: 'Approved', tone: 'green' },
  REJECTED: { label: 'Rejected', tone: 'red' },
};

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const s = STATUS[status] ?? { label: status.toLowerCase(), tone: 'slate' as const };
  return (
    <Badge tone={s.tone} dot>
      {s.label}
    </Badge>
  );
}

export function formatDate(iso: string | null) {
  return iso ? new Date(iso).toLocaleDateString('en-LK', { dateStyle: 'medium' }) : '—';
}

/**
 * Shows a payment slip. The file is fetched with the viewer's session (it's private) and
 * displayed from a temporary blob: URL — images inline, PDFs in an embedded viewer.
 */
export function SlipViewer({ paymentId, mimeType }: { paymentId: string; mimeType: string | null }) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let objectUrl: string | null = null;
    let cancelled = false;
    enrollApi
      .slip(paymentId)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch((err) => !cancelled && setError(apiErrors(err).message));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [paymentId]);

  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!url) return <div className="flex h-64 items-center justify-center rounded-lg bg-slate-100 text-sm text-slate-500">Loading slip…</div>;
  return (
    <div className="space-y-2">
      {mimeType === 'application/pdf' ? (
        <iframe src={url} title="Payment slip" className="h-[28rem] w-full rounded-lg border border-slate-200" />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="Payment slip" className="max-h-[32rem] w-full rounded-lg border border-slate-200 bg-slate-50 object-contain" />
      )}
      <a href={url} target="_blank" rel="noopener" className="text-sm font-medium text-brand-600 hover:text-brand-700">
        Open full size ↗
      </a>
    </div>
  );
}

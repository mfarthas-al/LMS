'use client';

import type { SessionInfo } from '@lms/shared';
import { KeyRound, Laptop, Smartphone } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { Alert, Avatar, Badge, Button, buttonClass, Skeleton } from '@/components/ui';
import { authApi } from '@/lib/api';
import { ROLE_LABEL } from '@/lib/auth';
import { apiErrors } from '@/lib/forms';

function describeDevice(s: SessionInfo) {
  if (s.deviceName) return s.deviceName;
  const ua = s.userAgent ?? '';
  if (/okhttp/i.test(ua)) return 'LMS app (Android)'; // the mobile app's HTTP client
  const browser = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
  return os ? `${browser} on ${os}` : browser;
}

function isMobile(s: SessionInfo) {
  return /Android|iPhone|iPad|Mobile|okhttp/i.test(s.userAgent ?? '') || /android|phone/i.test(s.deviceName ?? '');
}

/** Profile summary + signed-in devices, with sign-out per device. */
export function AccountPanel() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<SessionInfo[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    authApi
      .sessions()
      .then(setSessions)
      .catch((err) => setError(apiErrors(err).message));
  }, []);
  useEffect(load, [load]);

  async function revoke(id: string) {
    setBusy(id);
    try {
      await authApi.revokeSession(id);
      load();
    } catch (err) {
      setError(apiErrors(err).message);
    } finally {
      setBusy(null);
    }
  }

  if (!user) return null;
  return (
    <section className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
        <div className="flex items-center gap-4">
          <Avatar name={user.name} size="lg" />
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold">{user.name}</p>
            <p className="truncate text-sm text-slate-500">{user.email}</p>
          </div>
        </div>
        <dl className="mt-5 space-y-2.5 border-t border-slate-200/70 pt-5 text-sm">
          <Row label="Role" value={ROLE_LABEL[user.role]} />
          <Row label="Signed-in devices" value={sessions ? String(sessions.length) : '—'} />
        </dl>
        <Link href="/change-password" className={buttonClass('secondary', 'md', 'mt-5 w-full sm:w-auto')}>
          <KeyRound className="h-4 w-4" aria-hidden />
          Change password
        </Link>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
        <h3 className="text-[15px] font-semibold">Signed-in devices</h3>
        {user.role === 'STUDENT' && (
          <p className="mt-1 text-sm text-slate-500">
            Student accounts can be signed in on a limited number of devices. Signing in on a new one signs out the least
            recently used.
          </p>
        )}
        {error && (
          <div className="mt-3">
            <Alert>{error}</Alert>
          </div>
        )}
        <ul className="mt-3 divide-y divide-slate-200/70">
          {sessions === null && !error && (
            <li className="space-y-2 py-3">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-3 w-32" />
            </li>
          )}
          {sessions?.map((s) => {
            const Icon = isMobile(s) ? Smartphone : Laptop;
            return (
              <li key={s.id} className="flex items-center gap-3 py-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-slate-900">
                    <span className="truncate">{describeDevice(s)}</span>
                    {s.current && (
                      <Badge tone="green" dot>
                        This device
                      </Badge>
                    )}
                  </p>
                  <p className="text-xs text-slate-500">Last active {new Date(s.lastUsedAt).toLocaleString()}</p>
                </div>
                {!s.current && (
                  <Button type="button" variant="ghost" size="sm" loading={busy === s.id} onClick={() => revoke(s.id)}>
                    Sign out
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-slate-500">{label}</dt>
      <dd className="truncate text-right font-medium text-slate-900">{value}</dd>
    </div>
  );
}

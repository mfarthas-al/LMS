'use client';

import type { Role } from '@lms/shared';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { RequireAuth } from '@/components/auth/RequireAuth';
import { Button } from '@/components/ui';
import { ROLE_HOME, ROLE_LABEL } from '@/lib/auth';
import { cn } from '@/lib/utils';

/** `also`: other paths that belong to this section (for highlighting). */
const NAV: Record<Role, { href: string; label: string; also?: string[] }[]> = {
  STUDENT: [
    { href: '/student', label: 'Home' },
    { href: '/student/courses', label: 'Browse courses', also: ['/student/checkout'] },
    { href: '/student/my-courses', label: 'My courses', also: ['/student/learn'] },
    { href: '/student/payments', label: 'Payments' },
  ],
  TEACHER: [
    { href: '/teacher', label: 'Home' },
    { href: '/teacher/courses', label: 'My courses' },
  ],
  ADMIN: [
    { href: '/admin', label: 'Home' },
    { href: '/admin/users', label: 'Users' },
    { href: '/admin/courses', label: 'Courses' },
    { href: '/admin/payments', label: 'Payments' },
    { href: '/admin/settings', label: 'Settings' },
  ],
  SUPER_ADMIN: [
    { href: '/admin', label: 'Home' },
    { href: '/admin/users', label: 'Users' },
    { href: '/admin/courses', label: 'Courses' },
    { href: '/admin/payments', label: 'Payments' },
    { href: '/admin/settings', label: 'Settings' },
  ],
};

/** Signed-in layout: top bar with the user's name, role and a sign-out button. */
export function AppShell({ roles, children }: { roles: Role[]; children: ReactNode }) {
  return (
    <RequireAuth roles={roles}>
      <ShellChrome>{children}</ShellChrome>
    </RequireAuth>
  );
}

function ShellChrome({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  if (!user) return null;
  const nav = NAV[user.role];
  // Longest matching link is the active one ("/teacher" shouldn't light up on "/teacher/courses").
  const matches = (base: string) => pathname === base || pathname.startsWith(`${base}/`);
  const active = nav
    .flatMap((n) => [n.href, ...(n.also ?? [])].filter(matches).map((m) => ({ href: n.href, len: m.length })))
    .sort((a, b) => b.len - a.len)[0]?.href;
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex min-w-0 items-center gap-6">
            <Link href={ROLE_HOME[user.role]} className="text-lg font-bold tracking-tight text-indigo-700">
              LMS
            </Link>
            <nav className="hidden gap-1 sm:flex">
              {nav.map((n) => (
                <NavLink key={n.href} href={n.href} label={n.label} active={active === n.href} />
              ))}
            </nav>
          </div>
          <div className="flex min-w-0 items-center gap-3">
            <div className="min-w-0 text-right">
              <p className="truncate text-sm font-medium text-slate-900">{user.name}</p>
              <p className="text-xs text-slate-500">{ROLE_LABEL[user.role]}</p>
            </div>
            <Button variant="secondary" onClick={logout} className="px-3 py-2">
              Sign out
            </Button>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-2 sm:hidden">
          {nav.map((n) => (
            <NavLink key={n.href} href={n.href} label={n.label} active={active === n.href} />
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}

function NavLink({ href, label, active }: { href: string; label: string; active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition',
        active ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
      )}
    >
      {label}
    </Link>
  );
}

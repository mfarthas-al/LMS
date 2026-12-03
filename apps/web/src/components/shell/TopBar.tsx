'use client';

import { Bell, ChevronDown, KeyRound, LifeBuoy, LogOut, Search, UserRound } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { Avatar } from '@/components/ui';
import { ROLE_HOME, ROLE_LABEL } from '@/lib/auth';
import { cn } from '@/lib/utils';

/** Small dropdown that closes on outside click, Escape and route change. */
function useDropdown() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return { open, setOpen, ref };
}

function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'absolute right-0 top-full z-50 mt-2 animate-pop-in overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-overlay',
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Desktop top bar: course search, notifications and the profile menu. */
export function TopBar() {
  const { user } = useAuth();
  const router = useRouter();
  const [q, setQ] = useState('');
  if (!user) return null;
  const base = ROLE_HOME[user.role];

  function submit(e: FormEvent) {
    e.preventDefault();
    const query = q.trim();
    router.push(`${base}/courses${query ? `?q=${encodeURIComponent(query)}` : ''}`);
  }

  return (
    <div className="mb-8 hidden items-center gap-4 lg:flex">
      <form onSubmit={submit} className="relative flex-1" role="search">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search your course here…"
          aria-label="Search courses"
          className="h-12 w-full rounded-2xl border border-slate-200 bg-white pl-11 pr-4 text-[15px] shadow-card outline-none transition placeholder:text-slate-400 focus:border-brand-400 focus:ring-4 focus:ring-brand-500/10 [&::-webkit-search-cancel-button]:hidden"
        />
      </form>
      <NotificationsMenu />
      <ProfileMenu />
    </div>
  );
}

/** Bell with an inbox panel. Notifications are not stored yet, so it shows an empty state. */
export function NotificationsMenu() {
  const { open, setOpen, ref } = useDropdown();
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label="Notifications"
        className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 lg:h-12 lg:w-12 lg:rounded-2xl lg:border lg:border-slate-200 lg:bg-white lg:shadow-card"
      >
        <Bell className="h-5 w-5" aria-hidden />
      </button>
      {open && (
        <Panel className="w-[min(22rem,calc(100vw-2rem))]">
          <div className="flex items-center justify-between border-b border-slate-200/70 px-4 py-3">
            <p className="text-sm font-semibold">Notifications</p>
          </div>
          <div className="flex flex-col items-center px-6 py-10 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <Bell className="h-5 w-5" aria-hidden />
            </span>
            <p className="mt-3 text-sm font-semibold">You’re all caught up</p>
            <p className="mt-1 text-xs text-slate-500">Payment updates and new lessons will appear here.</p>
          </div>
        </Panel>
      )}
    </div>
  );
}

/** Avatar chip with profile, password, help and sign-out links. */
export function ProfileMenu({ compact }: { compact?: boolean }) {
  const { user, logout } = useAuth();
  const { open, setOpen, ref } = useDropdown();
  if (!user) return null;
  const base = ROLE_HOME[user.role];
  const items = [
    { href: `${base}/profile`, label: 'My profile', icon: UserRound },
    { href: '/change-password', label: 'Change password', icon: KeyRound },
    ...(user.role === 'STUDENT' || user.role === 'TEACHER' ? [{ href: `${base}/help`, label: 'Help center', icon: LifeBuoy }] : []),
  ];

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label="Account menu"
        className={cn(
          'flex items-center gap-3 transition',
          compact
            ? 'rounded-full p-1 hover:bg-slate-100'
            : 'h-12 rounded-2xl border border-slate-200 bg-white pl-1.5 pr-3 shadow-card hover:border-slate-300',
        )}
      >
        <Avatar name={user.name} size={compact ? 'sm' : 'md'} />
        {!compact && (
          <>
            <span className="max-w-[10rem] text-left">
              <span className="block truncate text-sm font-semibold text-slate-900">{user.name}</span>
              <span className="block truncate text-xs font-medium text-brand-600">{ROLE_LABEL[user.role]}</span>
            </span>
            <ChevronDown className={cn('h-4 w-4 text-slate-400 transition', open && 'rotate-180')} aria-hidden />
          </>
        )}
      </button>
      {open && (
        <Panel className="w-64">
          <div className="flex items-center gap-3 bg-hero px-4 py-4 text-white">
            <Avatar name={user.name} className="bg-white/20 text-white ring-white/30" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{user.name}</p>
              <p className="truncate text-xs text-white/75">{user.email}</p>
            </div>
          </div>
          <ul className="p-1.5">
            {items.map(({ href, label, icon: Icon }) => (
              <li key={href}>
                <Link href={href} className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100">
                  <Icon className="h-4 w-4 text-slate-400" aria-hidden />
                  {label}
                </Link>
              </li>
            ))}
            <li className="mt-1 border-t border-slate-200/70 pt-1">
              <button
                type="button"
                onClick={logout}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50"
              >
                <LogOut className="h-4 w-4" aria-hidden />
                Sign out
              </button>
            </li>
          </ul>
        </Panel>
      )}
    </div>
  );
}

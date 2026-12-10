'use client';

import type { Announcement } from '@lms/shared';
import { Bell, ChevronDown, KeyRound, LifeBuoy, LogOut, Megaphone, Search, UserRound } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { Avatar } from '@/components/ui';
import { ANNOUNCEMENTS_CHANGED } from '@/features/announcements/events';
import { RoleBadge, timeAgo } from '@/features/admin/components/ActivityFeed';
import { communityApi } from '@/lib/api';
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
        'absolute right-0 top-full z-50 mt-2 animate-pop-in overflow-hidden rounded-3xl border border-black/[0.06] bg-white shadow-overlay',
        className,
      )}
    >
      {children}
    </div>
  );
}

/**
 * Desktop top bar: notifications and the profile menu. The subject search shows only on the
 * dashboard; other pages have their own search (subjects, users, payments…) or none.
 */
export function TopBar() {
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [q, setQ] = useState('');
  if (!user) return null;
  const base = ROLE_HOME[user.role];
  const showSearch = pathname === base;

  function submit(e: FormEvent) {
    e.preventDefault();
    const query = q.trim();
    router.push(`${base}/courses${query ? `?q=${encodeURIComponent(query)}` : ''}`);
  }

  return (
    <div className="mb-8 hidden items-center gap-4 lg:flex">
      {showSearch ? (
        <form onSubmit={submit} className="relative flex-1" role="search">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search your subject here…"
            aria-label="Search subjects"
            className="h-12 w-full rounded-full border border-black/[0.06] bg-white/85 pl-11 pr-4 text-[15px] shadow-pill outline-none backdrop-blur-md transition placeholder:text-slate-400 focus:ring-2 focus:ring-brand-600/30 [&::-webkit-search-cancel-button]:hidden"
          />
        </form>
      ) : (
        <div className="flex-1" />
      )}
      <NotificationsMenu />
      <ProfileMenu />
    </div>
  );
}

/** Bell with an inbox panel. Notifications are not stored yet, so it shows an empty state. */
function readSeen(key: string): number {
  try {
    return Number(localStorage.getItem(key) ?? 0) || 0;
  } catch {
    return 0;
  }
}

/** Bell with the latest announcements. A dot shows posts newer than the last time it was opened. */
export function NotificationsMenu() {
  const { user } = useAuth();
  const pathname = usePathname();
  const { open, setOpen, ref } = useDropdown();
  const [items, setItems] = useState<Announcement[] | null>(null);
  const [seenAt, setSeenAt] = useState(0);
  const seenKey = user ? `lms.announcements.seen.${user.id}` : '';

  useEffect(() => {
    if (!seenKey) return;
    setSeenAt(readSeen(seenKey));
    const load = () => communityApi.announcements({ pageSize: 5 }).then((d) => setItems(d.items), () => setItems([]));
    load();
    window.addEventListener(ANNOUNCEMENTS_CHANGED, load);
    return () => window.removeEventListener(ANNOUNCEMENTS_CHANGED, load);
  }, [seenKey, pathname]);

  const unread = (items ?? []).filter((a) => a.author.id !== user?.id && new Date(a.createdAt).getTime() > seenAt).length;
  const base = user ? ROLE_HOME[user.role] : '';

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next && items?.length) {
      const newest = Math.max(...items.map((a) => new Date(a.createdAt).getTime()));
      try {
        localStorage.setItem(seenKey, String(newest));
      } catch {
        /* private mode: the dot just stays */
      }
      setSeenAt(newest);
    }
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-label={unread ? `Notifications, ${unread} new` : 'Notifications'}
        className="relative flex h-10 w-10 items-center justify-center rounded-full text-slate-600 transition hover:bg-black/[0.04] lg:h-12 lg:w-12 lg:border lg:border-black/[0.06] lg:bg-white/85 lg:shadow-pill lg:backdrop-blur-md"
      >
        <Bell className="h-5 w-5" aria-hidden />
        {unread > 0 && (
          <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-coral px-1 text-[10px] font-semibold text-white ring-2 ring-white lg:right-2 lg:top-2">
            {unread}
          </span>
        )}
      </button>
      {open && (
        <Panel className="w-[min(22rem,calc(100vw-2rem))]">
          <div className="flex items-center justify-between border-b border-slate-200/70 px-4 py-3">
            <p className="text-sm font-semibold">Announcements</p>
            <Link href={`${base}/announcements`} className="text-xs font-medium text-brand-600 hover:text-brand-700">
              View all
            </Link>
          </div>
          {items && items.length > 0 ? (
            <ul className="max-h-[22rem] divide-y divide-slate-200/70 overflow-y-auto">
              {items.map((a) => (
                <li key={a.id}>
                  <Link href={`${base}/announcements`} className="flex gap-3 px-4 py-3 transition hover:bg-slate-50">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--coral-soft)] text-coral">
                      <Megaphone className="h-4 w-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 text-sm font-medium text-slate-900">{a.title}</span>
                      <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                        {a.author.name}
                        <RoleBadge role={a.author.role} />· {timeAgo(a.createdAt)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex flex-col items-center px-6 py-10 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                <Bell className="h-5 w-5" aria-hidden />
              </span>
              <p className="mt-3 text-sm font-semibold">You’re all caught up</p>
              <p className="mt-1 text-xs text-slate-500">New announcements will appear here.</p>
            </div>
          )}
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
            : 'h-12 rounded-full border border-black/[0.06] bg-white/85 pl-1.5 pr-3 shadow-pill backdrop-blur-md hover:border-black/20',
        )}
      >
        <Avatar name={user.name} size={compact ? 'sm' : 'md'} />
        {!compact && (
          <>
            <span className="max-w-[10rem] text-left">
              <span className="block truncate text-sm font-semibold text-brand-600">{user.name}</span>
              <span className="block truncate text-xs font-medium text-slate-500">{ROLE_LABEL[user.role]}</span>
            </span>
            <ChevronDown className={cn('h-4 w-4 text-slate-400 transition', open && 'rotate-180')} aria-hidden />
          </>
        )}
      </button>
      {open && (
        <Panel className="w-64">
          <div className="flex items-center gap-3 bg-hero px-4 py-4 text-white">
            <Avatar name={user.name} className="bg-white text-brand-600" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{user.name}</p>
              <p className="truncate text-xs text-white/75">{user.email}</p>
            </div>
          </div>
          <ul className="p-1.5">
            {items.map(({ href, label, icon: Icon }) => (
              <li key={href}>
                <Link href={href} className="flex items-center gap-3 rounded-full px-3 py-2 text-sm text-slate-700 hover:bg-[var(--sky)] hover:text-brand-600">
                  <Icon className="h-4 w-4 text-slate-400" aria-hidden />
                  {label}
                </Link>
              </li>
            ))}
            <li className="mt-1 border-t border-slate-200/70 pt-1">
              <button
                type="button"
                onClick={logout}
                className="flex w-full items-center gap-3 rounded-full px-3 py-2 text-sm text-red-600 hover:bg-red-50"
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

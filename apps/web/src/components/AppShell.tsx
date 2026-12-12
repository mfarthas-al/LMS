'use client';

import type { Role } from '@lms/shared';
import {
  BookOpen,
  CalendarDays,
  Compass,
  Bookmark,
  LifeBuoy,
  UserPlus,
  CreditCard,
  GraduationCap,
  History,
  LayoutDashboard,
  Megaphone,
  Library,
  LogOut,
  Menu,
  Settings,
  Users,
  X,
  type LucideIcon,
  Printer,
  ChartColumn,
  HandCoins,
  Receipt,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { RequireAuth } from '@/components/auth/RequireAuth';
import { NotificationsMenu, ProfileMenu, TopBar } from '@/components/shell/TopBar';
import { Avatar } from '@/components/ui';
import { FloatingShapes } from '@/features/home/motion';
import { ROLE_HOME, ROLE_LABEL } from '@/lib/auth';
import { cn } from '@/lib/utils';

type NavItem = { href: string; label: string; icon: LucideIcon; also?: string[] };
type NavGroup = { label?: string; items: NavItem[] };

const ADMIN_NAV: NavGroup[] = [
  { items: [{ href: '/admin', label: 'Overview', icon: LayoutDashboard }] },
  {
    label: 'Manage',
    items: [
      { href: '/admin/users', label: 'Users', icon: Users },
      { href: '/admin/courses', label: 'Subjects', icon: Library },
      { href: '/admin/payments', label: 'Payments', icon: CreditCard },
      { href: '/admin/handouts', label: 'Handouts', icon: Printer },
      { href: '/admin/announcements', label: 'Announcements', icon: Megaphone },
    ],
  },
  {
    label: 'Platform',
    items: [
      { href: '/admin/activity', label: 'Activity', icon: History },
      { href: '/admin/calendar', label: 'Calendar', icon: CalendarDays },
      { href: '/admin/settings', label: 'Settings', icon: Settings },
    ],
  },
];

/** `also`: other paths that belong to an item (for highlighting). */
const NAV: Record<Role, NavGroup[]> = {
  STUDENT: [
    { items: [{ href: '/student', label: 'Dashboard', icon: LayoutDashboard }] },
    {
      label: 'Learning',
      items: [
        { href: '/student/courses', label: 'Explore', icon: Compass, also: ['/student/checkout'] },
        { href: '/student/my-courses', label: 'My subjects', icon: BookOpen, also: ['/student/learn'] },
        { href: '/student/saved', label: 'Saved', icon: Bookmark },
        { href: '/student/calendar', label: 'Calendar', icon: CalendarDays },
        { href: '/student/announcements', label: 'Announcements', icon: Megaphone },
      ],
    },
    { label: 'Account', items: [{ href: '/student/payments', label: 'Payments', icon: CreditCard }] },
    {
      label: 'Support',
      items: [
        { href: '/student/invite', label: 'Invite a friend', icon: UserPlus },
        { href: '/student/help', label: 'Help center', icon: LifeBuoy },
      ],
    },
  ],
  TEACHER: [
    { items: [{ href: '/teacher', label: 'Dashboard', icon: LayoutDashboard }] },
    {
      label: 'Teaching',
      items: [
        { href: '/teacher/courses', label: 'My subjects', icon: Library },
        { href: '/teacher/students', label: 'My students', icon: GraduationCap },
        { href: '/teacher/handouts', label: 'Handouts', icon: Printer },
        { href: '/teacher/announcements', label: 'Announcements', icon: Megaphone },
        { href: '/teacher/calendar', label: 'Calendar', icon: CalendarDays },
      ],
    },
    {
      label: 'Money',
      items: [
        { href: '/teacher/earnings', label: 'Earnings', icon: HandCoins },
        { href: '/teacher/payments', label: 'Payments', icon: Receipt },
      ],
    },
    { label: 'Support', items: [{ href: '/teacher/help', label: 'Help center', icon: LifeBuoy }] },
  ],
  ADMIN: ADMIN_NAV,
  SUPER_ADMIN: [
    ...ADMIN_NAV.slice(0, 2),
    {
      label: 'Finance',
      items: [
        { href: '/admin/finance', label: 'Overview', icon: ChartColumn },
        { href: '/admin/finance/payouts', label: 'Teacher payouts', icon: HandCoins },
        { href: '/admin/finance/expenses', label: 'Expenses', icon: Receipt },
      ],
    },
    ...ADMIN_NAV.slice(2),
  ],
};

/** Signed-in layout: light sidebar on desktop, top bar + drawer on smaller screens. */
export function AppShell({ roles, children }: { roles: Role[]; children: ReactNode }) {
  return (
    <RequireAuth roles={roles}>
      <ShellChrome>{children}</ShellChrome>
    </RequireAuth>
  );
}

function ShellChrome({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Close the mobile drawer whenever the page changes.
  useEffect(() => setDrawerOpen(false), [pathname]);
  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setDrawerOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  if (!user) return null;
  const groups = NAV[user.role];
  const items = groups.flatMap((g) => g.items);
  // Longest matching link is the active one ("/teacher" shouldn't light up on "/teacher/courses").
  const matches = (base: string) => pathname === base || pathname.startsWith(`${base}/`);
  const active = items
    .flatMap((n) => [n.href, ...(n.also ?? [])].filter(matches).map((m) => ({ href: n.href, len: m.length })))
    .sort((a, b) => b.len - a.len)[0]?.href;

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[var(--sky)]">
      <FloatingShapes variant="page" />
      {/* Desktop sidebar: a floating white panel, like the home page cards */}
      <aside className="fixed bottom-3 left-3 top-3 z-30 hidden w-64 overflow-hidden rounded-[2rem] bg-white shadow-pill ring-1 ring-black/[0.05] lg:flex">
        <SidebarContent groups={groups} active={active} />
      </aside>

      {/* Mobile / tablet top bar */}
      <header className="sticky top-3 z-30 mx-3 mt-3 flex h-14 items-center justify-between rounded-full border border-black/[0.06] bg-white/85 pl-2 pr-2 shadow-pill backdrop-blur-md lg:hidden">
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="flex h-10 w-10 items-center justify-center rounded-full text-slate-600 hover:bg-black/[0.04]"
          aria-label="Open navigation"
        >
          <Menu className="h-5 w-5" />
        </button>
        <Brand href={ROLE_HOME[user.role]} />
        <div className="flex items-center gap-1">
          <NotificationsMenu />
          <ProfileMenu compact />
        </div>
      </header>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="absolute inset-0 animate-fade-in bg-brand-900/30 backdrop-blur-[2px]" onClick={() => setDrawerOpen(false)} />
          <div className="absolute inset-y-2 left-2 flex w-72 max-w-[85vw] animate-slide-in-left overflow-hidden rounded-[2rem] bg-white shadow-overlay">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="absolute right-3 top-3.5 flex h-9 w-9 items-center justify-center rounded-full text-slate-500 hover:bg-black/[0.04]"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent groups={groups} active={active} />
          </div>
        </div>
      )}

      <main className="relative z-10 lg:pl-[17.5rem]">
        <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-6">
          <TopBar />
          {/* Page sections rise in one after another, like the home page reveal. */}
          <div key={pathname} className="motion-safe:[&>*:nth-child(2)]:[animation-delay:80ms] motion-safe:[&>*:nth-child(3)]:[animation-delay:160ms] motion-safe:[&>*:nth-child(n+4)]:[animation-delay:240ms] motion-safe:[&>*]:animate-rise">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}

function Brand({ href }: { href: string }) {
  return (
    <Link href={href} className="flex items-center gap-2 rounded-full focus-visible:ring-2 focus-visible:ring-brand-500/40">
      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-white">
        <GraduationCap className="h-[17px] w-[17px]" aria-hidden />
      </span>
      <span className="text-[15px] font-bold tracking-tight text-brand-600">LMS</span>
    </Link>
  );
}

function SidebarContent({ groups, active }: { groups: NavGroup[]; active?: string }) {
  const { user, logout } = useAuth();
  if (!user) return null;
  return (
    <div className="flex min-h-0 w-full flex-col">
      <div className="flex h-[4.5rem] shrink-0 items-center px-6">
        <Brand href={ROLE_HOME[user.role]} />
      </div>

      <nav className="scrollbar-thin flex-1 space-y-6 overflow-y-auto px-3 py-4" aria-label="Main">
        {groups.map((g, i) => (
          <div key={g.label ?? i}>
            {g.label && (
              <p className="mb-2 flex items-center gap-2 px-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                {g.label}
              </p>
            )}
            <ul className="space-y-0.5">
              {g.items.map((n) => {
                const isActive = active === n.href;
                return (
                  <li key={n.href}>
                    <Link
                      href={n.href}
                      aria-current={isActive ? 'page' : undefined}
                      className={cn(
                        'group relative flex h-10 items-center gap-3 rounded-full px-3.5 text-sm font-medium transition',
                        isActive
                          ? 'bg-brand-600 font-semibold text-white'
                          : 'text-slate-600 hover:bg-[var(--sky)] hover:text-brand-600',
                      )}
                    >
                      <n.icon
                        className={cn(
                          'h-[18px] w-[18px] shrink-0',
                          isActive ? 'text-white' : 'text-slate-400 group-hover:text-brand-600',
                        )}
                        aria-hidden
                      />
                      <span className="flex-1">{n.label}</span>
                      {isActive && <span className="h-1.5 w-1.5 rounded-full bg-coral" aria-hidden />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 p-3">
        <div className="flex items-center gap-3 rounded-full bg-[var(--sky)] py-1.5 pl-1.5 pr-2">
          <Avatar name={user.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-brand-600">{user.name}</p>
            <p className="truncate text-xs text-slate-500">{ROLE_LABEL[user.role]}</p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-slate-500 transition hover:text-coral"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

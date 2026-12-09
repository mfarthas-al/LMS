'use client';

import type { Role } from '@lms/shared';
import {
  BookOpen,
  CalendarDays,
  Compass,
  Heart,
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
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { RequireAuth } from '@/components/auth/RequireAuth';
import { NotificationsMenu, ProfileMenu, TopBar } from '@/components/shell/TopBar';
import { Avatar } from '@/components/ui';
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
        { href: '/student/saved', label: 'Saved', icon: Heart },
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
        { href: '/teacher/announcements', label: 'Announcements', icon: Megaphone },
        { href: '/teacher/calendar', label: 'Calendar', icon: CalendarDays },
      ],
    },
    { label: 'Support', items: [{ href: '/teacher/help', label: 'Help center', icon: LifeBuoy }] },
  ],
  ADMIN: ADMIN_NAV,
  SUPER_ADMIN: ADMIN_NAV,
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
    <div className="min-h-screen bg-slate-50">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200 bg-white lg:flex">
        <SidebarContent groups={groups} active={active} />
      </aside>

      {/* Mobile / tablet top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur lg:hidden">
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="-ml-2 flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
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
          <div className="absolute inset-0 animate-fade-in bg-slate-900/30" onClick={() => setDrawerOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] animate-slide-in-left bg-white shadow-overlay">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="absolute right-3 top-3.5 flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent groups={groups} active={active} />
          </div>
        </div>
      )}

      <main className="lg:pl-64">
        <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-6">
          <TopBar />
          {children}
        </div>
      </main>
    </div>
  );
}

function Brand({ href }: { href: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5 rounded-lg focus-visible:ring-2 focus-visible:ring-brand-500/40">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white shadow-xs">
        <GraduationCap className="h-[18px] w-[18px]" aria-hidden />
      </span>
      <span className="text-[15px] font-semibold tracking-tight text-slate-900">LMS</span>
    </Link>
  );
}

function SidebarContent({ groups, active }: { groups: NavGroup[]; active?: string }) {
  const { user, logout } = useAuth();
  if (!user) return null;
  return (
    <div className="flex min-h-0 w-full flex-col">
      <div className="flex h-16 shrink-0 items-center px-5">
        <Brand href={ROLE_HOME[user.role]} />
      </div>

      <nav className="scrollbar-thin flex-1 space-y-6 overflow-y-auto px-3 py-4" aria-label="Main">
        {groups.map((g, i) => (
          <div key={g.label ?? i}>
            {g.label && (
              <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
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
                        'group relative flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-brand-gradient text-white shadow-glow'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                      )}
                    >
                      {isActive && (
                        <span className="absolute -left-3 top-1.5 h-7 w-[3px] rounded-r-full bg-brand-600" aria-hidden />
                      )}
                      <n.icon
                        className={cn(
                          'h-[18px] w-[18px] shrink-0',
                          isActive ? 'text-white' : 'text-slate-400 group-hover:text-slate-600',
                        )}
                        aria-hidden
                      />
                      {n.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-slate-200 p-3">
        <div className="flex items-center gap-3 rounded-xl px-2 py-2">
          <Avatar name={user.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-900">{user.name}</p>
            <p className="truncate text-xs text-slate-500">{ROLE_LABEL[user.role]}</p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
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

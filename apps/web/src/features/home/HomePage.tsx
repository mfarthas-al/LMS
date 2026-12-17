'use client';

import {
  formatLkr,
  LEVEL_LABEL,
  MEDIUM_LABEL,
  STREAM_LABEL,
  STREAMS,
  type HomeCourse,
  type HomeData,
  type HomeTeacher,
  type Level,
  type Role,
  type Stream,
} from '@lms/shared';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  GraduationCap,
  Play,
  Plus,
  Search,
  Smartphone,
  Menu,
  X,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type React from 'react';
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { nextStepFor } from '@/lib/auth';
import { cn } from '@/lib/utils';
import { fetchHomeDataInBrowser } from './data';
import { CountUp, FloatingShapes, Reveal } from './motion';

/* Style notes: content and order follow the client's home page brief; the calm look (warm paper
   background, serif display headings, floating pill menu, large soft panels) is inspired by craft.do. */

/* Test palette (60/30/10): sky background, ocean structure, coral accents. Change here to try others. */
const PALETTE = {
  '--sky': '#EAF4FB',
  '--sky-2': '#D6EAF7',
  '--ocean': '#0B4A6F',
  '--ocean-2': '#0E5C89',
  '--coral': '#FF6B5A',
  '--coral-soft': '#FFE4E0',
} as React.CSSProperties;
const PAPER = 'bg-[var(--sky)]';
// Headings: bold sans like the reference. (The Fraunces serif is no longer loaded: Google's font
// links for it broke the build, and the headings don't use it.)
const display = 'font-sans !font-bold tracking-[-0.035em]';
const container = 'mx-auto w-full max-w-6xl px-4 sm:px-6';

const NAV = [
  { href: '/courses', label: 'Subjects' },
  { href: '/#free-classes', label: 'Free classes' },
  { href: '/#streams', label: 'Streams' },
  { href: '/#teachers', label: 'Teachers' },
  { href: '/#faq', label: 'FAQ' },
];

/** Soft card colours, picked per subject so the same subject always looks the same. */
const TINTS = [
  { card: 'bg-white', ink: 'text-[var(--ocean)]' },
  { card: 'bg-[var(--sky-2)]', ink: 'text-[var(--ocean)]' },
  { card: 'bg-[var(--coral-soft)]', ink: 'text-[var(--coral)]' },
];
function tintFor(key: string) {
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TINTS[h % TINTS.length]!;
}

function initials(name: string): string {
  const parts = name.replace(/\./g, ' ').trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1]![0] : '')).toUpperCase();
}

/** Short subject word for the big card label ("Combined Mathematics" → "Maths"). */
function subjectWord(c: HomeCourse): string {
  const s = (c.subject ?? c.title).trim();
  if (/math/i.test(s)) return 'Maths';
  if (/biolog/i.test(s)) return 'Bio';
  if (/english/i.test(s)) return 'English';
  const first = s.split(/\s+/)[0] ?? s;
  return first.length > 9 ? first.slice(0, 9) : first;
}

const courseHref = (id: string) => `/courses/${id}`;

export function HomePage({ initial }: { initial: HomeData | null }) {
  const { user } = useAuth();
  const [data, setData] = useState<HomeData | null>(initial);

  // The server render gave up (API asleep or down): fetch from the browser instead.
  useEffect(() => {
    if (initial) return;
    let alive = true;
    fetchHomeDataInBrowser().then((d) => alive && d && setData(d));
    return () => {
      alive = false;
    };
  }, [initial]);

  const courses = data?.courses ?? [];
  const free = courses.filter((c) => c.priceCents === 0);

  return (
    <div style={PALETTE} className={cn('relative min-h-screen overflow-x-clip text-[var(--ocean)]', PAPER)}>
      <FloatingShapes variant="page" />
      <TopNav signedIn={!!user} dashboardHref={user ? nextStepFor(user) : '/login'} dashboardLabel={user ? homeLabel(user.role) : ''} />
      <main className="relative z-10">
        <Hero courses={courses} free={free} />
        {data && data.stats.courses > 0 && <Stats stats={data.stats} />}
        {free.length > 0 && <FreeClasses free={free} />}
        <Streams courses={courses} />
        {data && data.teachers.length > 0 && <Teachers teachers={data.teachers} />}
        <HowItWorks signedIn={!!user} />
        <Features />
        <Faq />
        {!user && <FinalCta />}
      </main>
      <Footer />
    </div>
  );
}

/**
 * The home page's header, background and footer around another public page (subjects, privacy,
 * terms), so visitors stay in the same site.
 */
export function MarketingShell({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  return (
    <div style={PALETTE} className={cn('relative min-h-screen overflow-x-clip text-[var(--ocean)]', PAPER)}>
      <FloatingShapes variant="page" />
      <TopNav signedIn={!!user} dashboardHref={user ? nextStepFor(user) : '/login'} dashboardLabel={user ? homeLabel(user.role) : ''} />
      <main className={cn(container, 'relative z-10 pb-16 pt-10 sm:pt-14')}>{children}</main>
      <Footer />
    </div>
  );
}

/* ───────────────────────── Menu ───────────────────────── */

/** Button for a signed-in visitor, worded for their role. */
function homeLabel(role: Role): string {
  if (role === 'STUDENT') return 'Continue learning';
  if (role === 'TEACHER') return 'Teaching panel';
  return 'Admin panel';
}

function TopNav({ signedIn, dashboardHref, dashboardLabel }: { signedIn: boolean; dashboardHref: string; dashboardLabel: string }) {
  return (
    <header className="sticky top-3 z-30 px-3 pt-3 sm:top-4">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 rounded-full border border-black/[0.06] bg-white/85 pl-3 pr-2 shadow-[0_6px_24px_-12px_rgb(23_32_51/0.18)] backdrop-blur-md">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--ocean)] text-white">
            <GraduationCap className="h-[17px] w-[17px]" aria-hidden />
          </span>
          <span className="text-[15px] font-semibold tracking-tight">LMS</span>
        </Link>
        <nav aria-label="Sections" className="hidden items-center gap-1 md:flex">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} className="rounded-full px-3 py-1.5 text-sm text-slate-600 transition hover:bg-black/[0.04] hover:text-[var(--ocean)]">
              {n.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-1.5">
          <SectionMenu />
          {signedIn ? (
            <Link href={dashboardHref} className="rounded-full bg-[var(--ocean)] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[var(--ocean-2)]">
              {dashboardLabel}
            </Link>
          ) : (
            <>
              <Link href="/login" className="rounded-full px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-black/[0.04]">
                Sign in
              </Link>
              <Link href="/register" className="rounded-full bg-[var(--coral)] px-4 py-2 text-sm font-semibold text-white shadow-[0_6px_16px_-6px_var(--coral)] transition hover:brightness-105">
                Start free
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

/** Phones: the section links (hidden in the bar below md) in a small drop-down. */
function SectionMenu() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [open]);
  return (
    <div className="md:hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={open ? 'Close menu' : 'Open menu'}
        className="flex h-10 w-10 items-center justify-center rounded-full text-slate-700 transition hover:bg-black/[0.04]"
      >
        {open ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />}
      </button>
      {open && (
        <nav
          aria-label="Sections"
          className="absolute right-3 top-full z-40 mt-2 w-48 overflow-hidden rounded-2xl bg-white py-1.5 shadow-raised ring-1 ring-black/[0.06]"
        >
          {NAV.map((n) => (
            <a key={n.href} href={n.href} onClick={() => setOpen(false)} className="block px-4 py-3 text-sm text-slate-700 hover:bg-[var(--sky)]">
              {n.label}
            </a>
          ))}
        </nav>
      )}
    </div>
  );
}

/* ───────────────────────── Hero ───────────────────────── */

function Hero({ courses, free }: { courses: HomeCourse[]; free: HomeCourse[] }) {
  const router = useRouter();
  const [q, setQ] = useState('');

  // Popular = the most enrolled subjects, e.g. "A/L ICT".
  const popular = useMemo(() => {
    const seen = new Set<string>();
    const out: { label: string; href: string }[] = [];
    for (const c of courses) {
      const label = [c.level ? LEVEL_LABEL[c.level] : null, c.subject].filter(Boolean).join(' ');
      if (c.subject && !seen.has(label)) {
        seen.add(label);
        // Search the subject within its level, e.g. ICT in O/L.
        const params = new URLSearchParams({ q: c.subject, ...(c.level ? { level: c.level } : {}) });
        out.push({ label, href: `/courses?${params}` });
      }
      if (out.length === 3) break;
    }
    return out;
  }, [courses]);

  const matches = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (t.length < 2) return [];
    return courses
      .filter((c) => [c.title, c.subject, c.grade, c.teacher.name].some((v) => v?.toLowerCase().includes(t)))
      .slice(0, 5);
  }, [q, courses]);

  function submit(e: FormEvent) {
    e.preventDefault();
    const t = q.trim();
    router.push(t ? `/courses?q=${encodeURIComponent(t)}` : '/courses');
  }

  const freeTeachers = [...new Map(free.map((c) => [c.teacher.id, c.teacher])).values()].slice(0, 4);

  return (
    <section className={cn(container, 'pb-10 pt-14 sm:pt-20')}>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="relative overflow-hidden rounded-[2rem] bg-white px-6 py-10 shadow-[0_1px_0_rgb(0_0_0/0.04)] ring-1 ring-black/[0.05] sm:px-12 sm:py-14">
          <FloatingShapes variant="hero" />
          <div className="relative z-10">
          <span className="inline-flex items-center gap-2 rounded-full bg-[var(--ocean)] px-3 py-1 text-xs font-medium text-white">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-[var(--coral)]" />
            O/L and A/L · Sinhala · Tamil · English
          </span>
          <h1 className={cn(display, 'mt-6 max-w-2xl text-[var(--ocean)] text-[2.5rem] leading-[1.05] sm:text-[3.6rem]')}>
            Learn from Sri Lanka&apos;s <span className="text-[var(--ocean)] underline decoration-[var(--coral)] decoration-[0.1em] underline-offset-[0.12em] [text-decoration-skip-ink:none]">best teachers</span>.
          </h1>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-slate-600">
            Structured video lessons and study materials, on the web and on your Android phone.
          </p>

          <form onSubmit={submit} className="relative mt-8 max-w-xl" role="search">
            <div className="flex items-center gap-2 rounded-full bg-[var(--sky)] p-1.5 pl-4 ring-1 ring-black/[0.04] focus-within:ring-2 focus-within:ring-[color:color-mix(in_srgb,var(--ocean)_30%,transparent)]">
              <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search subjects or teachers"
                aria-label="Search subjects"
                className="min-w-0 flex-1 bg-transparent py-2 text-[15px] outline-none placeholder:text-slate-400"
              />
              <button type="submit" className="rounded-full bg-[var(--ocean)] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--ocean-2)]">
                Search
              </button>
            </div>
            {matches.length > 0 && (
              <ul className="absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-2xl bg-white py-1.5 shadow-raised ring-1 ring-black/[0.06]">
                {matches.map((c) => (
                  <li key={c.id}>
                    <Link href={courseHref(c.id)} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-slate-50">
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{c.title}</span>
                        <span className="block truncate text-xs text-slate-500">{c.teacher.name}</span>
                      </span>
                      <span className="shrink-0 text-xs font-semibold text-slate-500">{c.priceCents === 0 ? 'Free' : c.fromUnitPriceCents != null ? `from ${formatLkr(c.fromUnitPriceCents)} / unit` : formatLkr(c.priceCents)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </form>

          {popular.length > 0 && (
            <div className="mt-5 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-slate-500">Popular</span>
              {popular.map((p) => (
                <Link
                  key={p.label}
                  href={p.href}
                  className="rounded-full border border-black/[0.08] px-3 py-1.5 text-slate-700 transition hover:border-black/20 hover:bg-black/[0.02]"
                >
                  {p.label}
                </Link>
              ))}
            </div>
          )}
          </div>
        </div>

        <div className="flex flex-col gap-5">
          <a
            href={free.length ? '#free-classes' : '/register'}
            className="group flex flex-1 flex-col justify-between rounded-[2rem] bg-[var(--ocean)] p-7 text-white transition hover:bg-[var(--ocean-2)]"
          >
            <div>
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-white/80">
                <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-[var(--coral)]" />
                Free to watch
              </p>
              {free.length > 0 ? (
                <>
                  <p className={cn(display, 'mt-3 text-7xl font-medium leading-none text-white')}>{free.length}</p>
                  <p className="mt-3 text-[15px] text-white/80">
                    free {free.length === 1 ? 'class' : 'classes'}, from {freeTeachers.length === 1 ? 'our teacher' : 'our teachers'}
                  </p>
                </>
              ) : (
                <p className={cn(display, 'mt-3 text-3xl font-medium leading-tight text-white')}>Free classes from every teacher</p>
              )}
            </div>
            <HeroArt />
            <div className="mt-8 flex items-center justify-between gap-3">
              <div className="flex -space-x-2">
                {freeTeachers.map((t) => (
                  <span
                    key={t.id}
                    title={t.name}
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[11px] font-bold text-[var(--ocean)] ring-2 ring-[var(--ocean)]"
                  >
                    {initials(t.name)}
                  </span>
                ))}
              </div>
              <span className="inline-flex items-center gap-2.5 rounded-full bg-white py-1.5 pl-4 pr-1.5 text-sm font-semibold text-[var(--ocean)]">
                Watch now
                <span className="relative flex h-7 w-7 items-center justify-center rounded-full bg-[var(--coral)] text-white">
                  <span aria-hidden className="absolute inset-0 rounded-full bg-[var(--coral)] motion-safe:animate-pulse-ring" />
                  <ArrowRight className="relative h-3.5 w-3.5" aria-hidden />
                </span>
              </span>
            </div>
          </a>
        </div>
      </div>
    </section>
  );
}

function HeroArt() {
  return (
    <div aria-hidden className="relative mx-auto mt-6 w-full max-w-[15rem] transition duration-500 group-hover:-rotate-2 group-hover:scale-[1.03]">
      <Image
        src="/home/hero-books.webp"
        alt=""
        width={900}
        height={757}
        priority
        sizes="15rem"
        className="relative z-10 w-full drop-shadow-[0_24px_24px_rgb(0_0_0/0.35)] motion-safe:animate-float"
      />
      <Image
        src="/home/play-bubble.webp"
        alt=""
        width={320}
        height={240}
        sizes="5rem"
        className="absolute -left-4 -top-2 z-20 w-16 -rotate-12 drop-shadow-lg motion-safe:animate-drift"
      />
      <Image
        src="/home/notebook.webp"
        alt=""
        width={360}
        height={241}
        sizes="6rem"
        className="absolute -bottom-2 -right-5 z-20 w-20 rotate-6 drop-shadow-lg motion-safe:animate-drift-slow"
      />
    </div>
  );
}

/* ───────────────────────── Numbers ───────────────────────── */

function Stats({ stats }: { stats: HomeData['stats'] }) {
  const items = [
    { n: stats.courses, label: 'Subjects published' },
    { n: stats.students, label: 'Students enrolled' },
    { n: stats.teachers, label: stats.teachers === 1 ? 'Teacher' : 'Teachers' },
  ];
  return (
    <section className={cn(container, 'pb-6')}>
      <Reveal>
      <dl className="grid grid-cols-3 divide-x divide-black/[0.06] rounded-[1.75rem] bg-white ring-1 ring-black/[0.05]">
        {items.map((i) => (
          <div key={i.label} className="px-4 py-6 sm:px-8">
            <dd className={cn(display, 'text-3xl font-medium sm:text-5xl')}><CountUp value={i.n} /></dd>
            <dt className="mt-1.5 text-xs text-slate-500 sm:text-sm">{i.label}</dt>
          </div>
        ))}
      </dl>
      </Reveal>
    </section>
  );
}

/* ───────────────────────── Free classes ───────────────────────── */

function SectionHead({ eyebrow, title, text, children }: { eyebrow: string; title: string; text?: string; children?: ReactNode }) {
  return (
    <Reveal className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ocean)]">
          <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-[var(--coral)]" />
          {eyebrow}
        </p>
        <h2 className={cn(display, 'mt-3 text-4xl font-medium leading-[1.08] text-[var(--ocean)] sm:text-5xl')}>{title}</h2>
        {text && <p className="mt-3 text-[15px] text-slate-600">{text}</p>}
      </div>
      {children}
    </Reveal>
  );
}

function FreeClasses({ free }: { free: HomeCourse[] }) {
  const [level, setLevel] = useState<Level | 'ALL'>('ALL');
  const rail = useRef<HTMLDivElement>(null);
  const shown = level === 'ALL' ? free : free.filter((c) => c.level === level);
  const hasLevels = free.some((c) => c.level);

  const scroll = (dir: 1 | -1) => rail.current?.scrollBy({ left: dir * (rail.current.clientWidth * 0.8), behavior: 'smooth' });
  // Show the arrows only when the cards don't all fit.
  const [overflows, setOverflows] = useState(false);
  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    const check = () => setOverflows(el.scrollWidth > el.clientWidth + 1);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [shown.length]);

  return (
    <section id="free-classes" className="scroll-mt-24 py-20">
      <div className={container}>
        <SectionHead
          eyebrow="Free classes"
          title="Start free. Pick any teacher."
          text={`Showing ${shown.length} free ${shown.length === 1 ? 'class' : 'classes'}. Watch with a free account, no payment needed.`}
        >
          <div className="flex items-center gap-2">
            {hasLevels &&
              (['ALL', 'AL', 'OL'] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLevel(l)}
                  aria-pressed={level === l}
                  className={cn(
                    'rounded-full px-4 py-2 text-sm font-medium transition',
                    level === l ? 'bg-[var(--ocean)] text-white' : 'bg-white text-slate-700 ring-1 ring-black/[0.08] hover:ring-black/20',
                  )}
                >
                  {l === 'ALL' ? 'All levels' : LEVEL_LABEL[l]}
                </button>
              ))}
            {overflows && (
            <>
            <span className="mx-1 hidden h-6 w-px bg-black/10 sm:block" />
            <button type="button" onClick={() => scroll(-1)} aria-label="Previous" className="flex h-10 w-10 items-center justify-center rounded-full bg-white ring-1 ring-black/[0.08] hover:ring-black/20">
              <ArrowLeft className="h-4 w-4" aria-hidden />
            </button>
            <button type="button" onClick={() => scroll(1)} aria-label="Next" className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--ocean)] text-white hover:bg-[var(--ocean-2)]">
              <ArrowRight className="h-4 w-4" aria-hidden />
            </button>
            </>
            )}
          </div>
        </SectionHead>
        {shown.length === 0 && (
          <p className="mt-8 rounded-[1.75rem] bg-white px-6 py-8 text-center text-slate-600 ring-1 ring-black/[0.05]">
            No free {level === 'ALL' ? '' : `${LEVEL_LABEL[level]} `}classes yet.{' '}
            <Link href={level === 'ALL' ? '/courses' : `/courses?level=${level}`} className="font-semibold text-[var(--ocean)] underline underline-offset-4">
              Browse {level === 'ALL' ? '' : `${LEVEL_LABEL[level]} `}subjects
            </Link>
          </p>
        )}
      </div>

      <div
        ref={rail}
        className="mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-4 pb-4 [scrollbar-width:none] sm:px-[max(1.5rem,calc((100vw-72rem)/2+1.5rem))] [&::-webkit-scrollbar]:hidden"
      >
        {shown.map((c) => {
          const tint = tintFor(c.subject ?? c.title);
          return (
            <Link
              key={c.id}
              href={courseHref(c.id)}
              className={cn('group relative flex h-72 w-64 shrink-0 snap-start flex-col justify-between overflow-hidden rounded-[1.75rem] p-5 transition duration-300 hover:-translate-y-1 hover:rotate-[-1deg] hover:shadow-[0_18px_40px_-22px_var(--ocean)]', tint.card)}
            >
              <div className="flex items-center justify-between">
                <div className="flex gap-1.5">
                  {c.level && <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-bold">{LEVEL_LABEL[c.level]}</span>}
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[var(--coral)]">FREE</span>
                </div>
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--ocean)] text-white transition group-hover:scale-105">
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden />
                </span>
              </div>
              <p className={cn(display, 'text-6xl font-semibold leading-none', tint.ink)}>{subjectWord(c)}</p>
              <div>
                <p className="line-clamp-2 text-[15px] font-semibold leading-snug">{c.title}</p>
                <p className="mt-2 flex items-center gap-2 text-sm text-slate-700">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[10px] font-bold">{initials(c.teacher.name)}</span>
                  {c.teacher.name}
                </p>
                <p className="mt-2 text-xs text-slate-600">
                  {[`${c.lessonCount} ${c.lessonCount === 1 ? 'lesson' : 'lessons'}`, c.medium ? MEDIUM_LABEL[c.medium] : null].filter(Boolean).join(' · ')}
                </p>
              </div>
            </Link>
          );
        })}
        {shown.length === 0 && <p className="py-10 text-sm text-slate-500">No free classes for this level yet.</p>}
      </div>
    </section>
  );
}

/* ───────────────────────── Browse by stream ───────────────────────── */

type Tab = { key: string; label: string; sub: string; courses: HomeCourse[] };

function Streams({ courses }: { courses: HomeCourse[] }) {
  const tabs = useMemo<Tab[]>(() => {
    const out: Tab[] = STREAMS.map((s: Stream) => ({
      key: s,
      label: `A/L ${STREAM_LABEL[s]}`,
      sub: 'A/L',
      courses: courses.filter((c) => c.level === 'AL' && c.stream === s),
    }));
    out.push({ key: 'OL', label: 'O/L', sub: 'O/L', courses: courses.filter((c) => c.level === 'OL') });
    return out.filter((t) => t.courses.length > 0);
  }, [courses]);
  const [active, setActive] = useState<string | null>(null);
  if (tabs.length === 0) return null;
  const tab = tabs.find((t) => t.key === active) ?? tabs[0]!;
  const subjects = [...new Set(tab.courses.map((c) => c.subject).filter(Boolean))].slice(0, 5);
  const top = [...tab.courses].sort((a, b) => b.enrolledCount - a.enrolledCount).slice(0, 3);

  return (
    <section id="streams" className={cn(container, 'scroll-mt-24 py-16')}>
      <SectionHead eyebrow="Browse by stream" title="See what students in your stream choose" />
      <div className="mt-8 flex flex-wrap gap-2" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={t.key === tab.key}
            onClick={() => setActive(t.key)}
            className={cn(
              'rounded-full px-4 py-2 text-sm font-medium transition',
              t.key === tab.key ? 'bg-[var(--ocean)] text-white' : 'bg-white text-slate-700 ring-1 ring-black/[0.08] hover:ring-black/20',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      <Reveal className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <div className="relative flex min-h-[17rem] flex-col justify-between overflow-hidden rounded-[1.75rem] bg-[var(--ocean)] p-7 text-white">
          {STREAM_ART[tab.key] && (
            <Image
              key={tab.key}
              {...STREAM_ART[tab.key]!}
              alt=""
              sizes="11rem"
              className="pointer-events-none absolute -bottom-4 -right-5 h-auto w-32 drop-shadow-[0_18px_24px_rgb(0_0_0/0.35)] motion-safe:animate-float"
            />
          )}
          <div className="relative">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-white/80">
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-[var(--coral)]" />
              {tab.sub}
            </p>
            <h3 className={cn(display, 'mt-2 text-3xl font-medium text-white')}>{tab.key === 'OL' ? 'Ordinary Level' : STREAM_LABEL[tab.key as Stream]}</h3>
            <p className="mt-3 max-w-[15rem] text-sm text-white/70">
              {tab.courses.length} {tab.courses.length === 1 ? 'subject' : 'subjects'}
              {subjects.length > 0 && ` · ${subjects.join(', ')}`}
            </p>
          </div>
          <Link href={tab.key === 'OL' ? '/courses?level=OL' : `/courses?level=AL&stream=${tab.key}`} className="relative mt-10 inline-flex w-fit items-center gap-2.5 rounded-full bg-white py-1.5 pl-5 pr-1.5 text-sm font-semibold text-[var(--ocean)] transition hover:bg-[var(--sky)]">
            Browse {tab.label}
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--coral)] text-white">
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </span>
          </Link>
        </div>
        <div className="min-w-0 rounded-[1.75rem] bg-white p-3 ring-1 ring-black/[0.05] sm:p-5">
          <p className="px-2 pt-1 text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">Popular in this stream</p>
          <ol className="mt-2 divide-y divide-black/[0.05]">
            {top.map((c, i) => (
              <li key={c.id} className="flex items-center gap-4 px-2 py-4">
                <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold', i === 0 ? 'bg-[var(--ocean)] text-white' : 'bg-[var(--sky)] text-slate-600')}>{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 font-semibold leading-snug">{c.title}</p>
                  <p className="truncate text-sm text-slate-500">
                    {c.teacher.name}
                    {c.enrolledCount > 0 && ` · ${c.enrolledCount} ${c.enrolledCount === 1 ? 'student' : 'students'} enrolled`}
                  </p>
                </div>
                <span className="hidden shrink-0 font-semibold sm:block">{c.priceCents === 0 ? 'Free' : c.fromUnitPriceCents != null ? `from ${formatLkr(c.fromUnitPriceCents)} / unit` : formatLkr(c.priceCents)}</span>
                <Link href={courseHref(c.id)} className="shrink-0 px-2 py-2.5 text-sm font-semibold text-[var(--ocean)] underline decoration-[color:color-mix(in_srgb,var(--ocean)_30%,transparent)] decoration-2 underline-offset-4 transition hover:decoration-[var(--coral)]">
                  View subject
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </Reveal>
    </section>
  );
}

/* ───────────────────────── Teachers ───────────────────────── */

function Teachers({ teachers }: { teachers: HomeTeacher[] }) {
  return (
    <section id="teachers" className={cn(container, 'scroll-mt-24 py-16')}>
      <SectionHead eyebrow="Our teachers" title="Teachers who know the syllabus" />
      <ul className="mt-10 border-t border-[color:color-mix(in_srgb,var(--ocean)_70%,transparent)]">
        {teachers.map((t, i) => (
          <li key={t.id}>
            <Reveal delay={Math.min(i, 5) * 80}>
            <Link
              href={`/courses?q=${encodeURIComponent(t.name)}`}
              className="group flex items-center gap-4 border-b border-black/[0.08] py-6 transition hover:bg-white/60 sm:gap-6 sm:px-2"
            >
              <span className="hidden h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white text-sm font-bold ring-1 ring-black/[0.06] sm:flex">{initials(t.name)}</span>
              <div className="min-w-0 flex-1">
                <p className={cn(display, 'truncate text-2xl font-medium sm:text-3xl')}>{t.name}</p>
                {t.subjects.length > 0 && <p className="mt-1 truncate text-sm text-slate-500">{t.subjects.join(', ')}</p>}
              </div>
              <div className="flex shrink-0 gap-6 sm:gap-12">
                <div>
                  <p className="text-xl font-semibold">{t.courseCount}</p>
                  <p className="text-xs text-slate-500">{t.courseCount === 1 ? 'subject' : 'subjects'}</p>
                </div>
                <div>
                  <p className="text-xl font-semibold">{t.studentCount.toLocaleString('en-LK')}</p>
                  <p className="text-xs text-slate-500">{t.studentCount === 1 ? 'student' : 'students'}</p>
                </div>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--ocean)] text-white transition group-hover:rotate-45">
                <ArrowUpRight className="h-4 w-4" aria-hidden />
              </span>
            </Link>
            </Reveal>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ───────────────────────── How it works ───────────────────────── */

const STEPS = [
  { icon: Search, title: 'Find your subject', text: 'Pick a subject and a teacher you like.' },
  { icon: Play, title: 'Start learning', text: 'Watch a free class or unlock a full subject.' },
  { icon: Smartphone, title: 'Learn anywhere', text: 'On your laptop or phone, any time.' },
];

/** The dashed path that joins the steps (faded ocean; Tailwind can't fade a colour stored in a variable). */
const PATH = 'border-dashed border-[color-mix(in_srgb,var(--ocean)_28%,transparent)]';

function HowItWorks({ signedIn }: { signedIn: boolean }) {
  return (
    <section id="how" className={cn(container, 'scroll-mt-24 py-16')}>
      <SectionHead eyebrow="How it works" title="Start learning in three steps" />
      <ol className="relative mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
        {/* Phones: the path runs down beside the circles. Wider screens: across, centre to centre. */}
        <span aria-hidden className={cn('absolute bottom-8 left-8 top-8 border-l-2 md:hidden', PATH)} />
        <span aria-hidden className={cn('absolute left-[16.7%] right-[16.7%] top-8 hidden border-t-2 md:block', PATH)} />
        {STEPS.map((s, i) => {
          const last = i === STEPS.length - 1;
          const Icon = s.icon;
          return (
            <li key={s.title} className="relative">
              <Reveal delay={i * 150} className="flex gap-5 md:flex-col md:items-center md:text-center">
                <span
                  aria-hidden
                  className={cn(
                    'relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full text-white ring-8 ring-[var(--sky)] transition duration-300 hover:scale-105',
                    last ? 'bg-[var(--coral)] shadow-[0_12px_24px_-10px_var(--coral)]' : 'bg-[var(--ocean)] shadow-[0_12px_24px_-12px_var(--ocean)]',
                  )}
                >
                  <Icon className="h-7 w-7" />
                  <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-white text-xs font-bold text-[var(--ocean)] ring-1 ring-black/[0.06]">
                    {i + 1}
                  </span>
                </span>
                <div className="pt-1 md:pt-0">
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-[color-mix(in_srgb,var(--ocean)_60%,transparent)] md:mt-5">Step {i + 1}</p>
                  <h3 className="mt-1 text-lg font-semibold text-[var(--ocean)]">{s.title}</h3>
                  <p className="mx-auto mt-2 max-w-xs text-[15px] leading-relaxed text-slate-600">{s.text}</p>
                </div>
              </Reveal>
            </li>
          );
        })}
      </ol>
      {!signedIn && (
        <Reveal delay={450} className="mt-10 flex flex-col items-center gap-2 text-center">
          <Link
            href="/register"
            className="inline-flex items-center gap-2 rounded-full bg-[var(--coral)] px-6 py-3 text-sm font-semibold text-white shadow-[0_8px_20px_-8px_var(--coral)] transition hover:brightness-105"
          >
            Start free <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
          <p className="text-sm text-slate-600">Free classes open as soon as you sign up.</p>
        </Reveal>
      )}
    </section>
  );
}

type Art = { src: string; width: number; height: number };

/** 3D art per stream tab (files in public/home); tabs without art just show the panel. */
const STREAM_ART: Partial<Record<string, Art>> = {
  PHYSICAL_SCIENCE: { src: '/home/stream-physical-science.webp', width: 700, height: 688 },
  BIO_SCIENCE: { src: '/home/stream-bio-science.webp', width: 700, height: 697 },
  COMMERCE: { src: '/home/stream-commerce.webp', width: 700, height: 657 },
  ARTS: { src: '/home/stream-arts.webp', width: 700, height: 602 },
  TECHNOLOGY: { src: '/home/stream-technology.webp', width: 700, height: 694 },
  OL: { src: '/home/stream-ol.webp', width: 700, height: 610 },
};

const FEATURE_ART = {
  webAndroid: { src: '/home/feature-web-android.webp', width: 640, height: 426 },
  bankSlip: { src: '/home/feature-bank-slip.webp', width: 640, height: 585 },
  units: { src: '/home/feature-units.webp', width: 640, height: 621 },
  news: { src: '/home/feature-news.webp', width: 640, height: 600 },
  graduation: { src: '/home/cta-graduation.webp', width: 631, height: 640 },
} satisfies Record<string, Art>;

/* ───────────────────────── Features ───────────────────────── */

function Features() {
  return (
    <section className={cn(container, 'py-16')}>
      <SectionHead eyebrow="Why students stay" title="Everything you need to learn, in one place" />
      <Reveal className="mt-10 grid gap-4 md:grid-cols-6">
        <div className="grid gap-6 rounded-[1.75rem] bg-[var(--ocean)] p-7 text-white md:col-span-4 md:grid-cols-2 md:items-center">
          <div>
            <h3 className={cn(display, 'text-3xl font-medium text-white')}>Protected video lessons</h3>
            <p className="mt-3 text-[15px] leading-relaxed text-white/70">
              Watch in a focused player with fullscreen, and rotate-to-fullscreen on phones. Every subject is organised into units and lessons, so you always know what comes next.
            </p>
          </div>
          <Image
            src="/home/laptop-lesson.webp"
            alt=""
            width={800}
            height={592}
            sizes="(min-width: 768px) 22rem, 90vw"
            className="mx-auto w-full max-w-sm drop-shadow-[0_24px_30px_rgb(0_0_0/0.35)] transition duration-500 hover:-rotate-2 hover:scale-[1.03]"
          />
        </div>

        <div className="group rounded-[1.75rem] bg-white p-7 ring-1 ring-black/[0.05] md:col-span-2">
          <FeatureArt art={FEATURE_ART.news} />
          <h3 className="mt-4 text-lg font-semibold text-[var(--ocean)]">News from your teachers</h3>
          <div aria-hidden className="mt-4 space-y-2">
            <p className="w-fit rounded-2xl rounded-tl-md bg-[var(--sky)] px-3.5 py-2 text-sm">Seminar this Saturday, 9 AM</p>
            <p className="w-fit rounded-2xl rounded-tl-md bg-[var(--sky-2)] px-3.5 py-2 text-sm">New past-paper lesson added</p>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-slate-600">Announcements from teachers and the admin team, right in your account.</p>
        </div>

        <FeatureCard className="bg-white ring-1 ring-black/[0.05]" art={FEATURE_ART.webAndroid} title="Web and Android">
          Learn on a laptop at home or on your phone on the bus. Same account, same subjects.
        </FeatureCard>
        <FeatureCard className="bg-[var(--coral-soft)]" art={FEATURE_ART.bankSlip} title="Pay by bank slip">
          Deposit or transfer the fee, upload your slip, and your subject unlocks as soon as it’s approved.
        </FeatureCard>
        <FeatureCard className="bg-[var(--sky-2)]" art={FEATURE_ART.units} title="Units and lessons">
          Every subject is split into clear units and lessons, with free preview lessons before you buy.
        </FeatureCard>
      </Reveal>
    </section>
  );
}

/** A feature card's 3D picture: decorative, so screen readers skip it. */
function FeatureArt({ art }: { art: Art }) {
  return (
    <Image
      {...art}
      alt=""
      sizes="9rem"
      className="h-28 w-auto drop-shadow-[0_14px_18px_rgb(11_74_111/0.18)] transition duration-500 group-hover:-rotate-3 group-hover:scale-105"
    />
  );
}

function FeatureCard({ className, art, title, children }: { className: string; art: Art; title: string; children: ReactNode }) {
  return (
    <div className={cn('group rounded-[1.75rem] p-7 transition duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_-22px_var(--ocean)] md:col-span-2', className)}>
      <FeatureArt art={art} />
      <h3 className="mt-4 text-lg font-semibold text-[var(--ocean)]">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-slate-600">{children}</p>
    </div>
  );
}

/* ───────────────────────── FAQ ───────────────────────── */

const FAQ = [
  {
    q: 'Can I watch the free classes without paying?',
    a: 'Yes. Create a free account and every free class opens straight away. Paid subjects also show free preview lessons before you enroll.',
  },
  {
    q: 'How do I pay for a subject?',
    a: 'Open the subject, deposit or transfer the fee to the bank account shown, then upload a photo or PDF of your bank slip. Our team checks it and your subject unlocks.',
  },
  {
    q: 'Can I study on my phone?',
    a: 'Yes, in your phone’s browser or with our Android app. It is the same account and the same subjects on every device.',
  },
  {
    q: 'Which languages are available?',
    a: 'Subjects are taught in Sinhala, Tamil or English. Each subject shows its medium, so you can pick the one that suits you.',
  },
  {
    q: 'What if my payment slip is rejected?',
    a: 'You will see the reason on your Payments page. Upload a clearer or corrected slip and it goes back for review.',
  },
];

function Faq() {
  return (
    <section id="faq" className="mx-auto w-full max-w-3xl scroll-mt-24 px-4 py-16 sm:px-6">
      <div className="text-center">
        <p className="flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ocean)]">
          <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-[var(--coral)]" />
          Questions
        </p>
        <h2 className={cn(display, 'mt-3 text-4xl font-medium text-[var(--ocean)] sm:text-5xl')}>Before you enroll</h2>
      </div>
      <Reveal className="mt-10 space-y-3">
        {FAQ.map((f, i) => (
          <details key={f.q} open={i === 0} className="group rounded-2xl bg-white ring-1 ring-black/[0.05] open:shadow-card">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-6 py-5 font-semibold [&::-webkit-details-marker]:hidden">
              {f.q}
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--sky)] text-slate-700 transition group-open:rotate-45">
                <Plus className="h-4 w-4" aria-hidden />
              </span>
            </summary>
            <p className="px-6 pb-5 text-[15px] leading-relaxed text-slate-600">{f.a}</p>
          </details>
        ))}
      </Reveal>
    </section>
  );
}

/* ───────────────────────── Call to action + footer ───────────────────────── */

function FinalCta() {
  return (
    <section className={cn(container, 'py-16')}>
      <div className="relative overflow-hidden rounded-[2rem] bg-[var(--ocean)] px-7 py-12 text-white sm:px-14 sm:py-16">
        <FloatingShapes variant="cta" />
        <div className="relative flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
          <div className="max-w-lg">
            <h2 className={cn(display, 'text-4xl font-medium leading-[1.08] text-white sm:text-5xl')}>Start with a free class today</h2>
            <p className="mt-3 text-white/80">Create an account in a minute and open every free class straight away.</p>
          </div>
          <div className="flex flex-col items-start gap-5 md:items-center">
          <Image
            {...FEATURE_ART.graduation}
            alt=""
            sizes="10rem"
            className="h-32 w-auto drop-shadow-[0_20px_26px_rgb(0_0_0/0.35)] motion-safe:animate-float sm:h-40"
          />
          <div className="flex flex-wrap gap-3">
            <Link href="/register" className="rounded-full bg-[var(--coral)] px-6 py-3 text-sm font-semibold text-white shadow-[0_8px_20px_-8px_var(--coral)] transition hover:brightness-105">
              Create a free account
            </Link>
            <Link href="/courses" className="px-2 py-3 text-sm font-semibold text-white underline decoration-white/40 decoration-2 underline-offset-4 transition hover:decoration-[var(--coral)]">
              Browse subjects
            </Link>
          </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  const cols = [
    {
      title: 'Learn',
      links: [
        { href: '/courses', label: 'All subjects' },
        { href: '/#free-classes', label: 'Free classes' },
        { href: '/#streams', label: 'Subjects by stream' },
        { href: '/#teachers', label: 'Teachers' },
      ],
    },
    {
      title: 'Account',
      links: [
        { href: '/login', label: 'Sign in' },
        { href: '/register', label: 'Create account' },
        { href: '/register?role=teacher', label: 'Teach with us' },
        { href: '/#faq', label: 'Help and FAQ' },
      ],
    },
    {
      title: 'Legal',
      links: [
        { href: '/privacy', label: 'Privacy policy' },
        { href: '/terms', label: 'Terms of use' },
      ],
    },
  ];
  return (
    <footer className="mt-10 overflow-hidden rounded-t-[2rem] bg-[var(--ocean)] text-white">
      <div className={cn(container, 'grid grid-cols-1 gap-10 pt-14 sm:grid-cols-3 md:grid-cols-[minmax(0,1.4fr)_1fr_1fr_1fr]')}>
        <div>
          <span className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--coral)]">
              <GraduationCap className="h-[17px] w-[17px]" aria-hidden />
            </span>
            <span className="font-semibold">LMS</span>
          </span>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/60">Structured video lessons and study materials for O/L and A/L students across Sri Lanka.</p>
        </div>
        {cols.map((c) => (
          <div key={c.title}>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/40">{c.title}</p>
            <ul className="mt-3 space-y-0.5 text-sm">
              {c.links.map((l) => (
                <li key={l.label}>
                  <Link href={l.href} className="inline-block py-1.5 text-white/80 transition hover:text-white">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className={cn(container, 'mt-12 border-t border-white/10 py-6 text-xs text-white/50')}>© {new Date().getFullYear()} LMS. All rights reserved.</div>
      <p aria-hidden className={cn(display, 'select-none px-4 pb-2 text-center text-[13vw] font-semibold leading-[0.9] text-white/[0.06] sm:px-6')}>
        irfanict.edu.lk
      </p>
    </footer>
  );
}

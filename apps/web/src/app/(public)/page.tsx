'use client';

import {
  ArrowRight,
  BadgeCheck,
  GraduationCap,
  Landmark,
  Layers,
  MonitorSmartphone,
  PlayCircle,
  Presentation,
  ShieldCheck,
} from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/components/auth/AuthProvider';
import { buttonClass } from '@/components/ui';
import { CourseCover } from '@/features/courses/components/CourseCover';
import { nextStepFor } from '@/lib/auth';

const FEATURES = [
  { icon: Layers, title: 'Structured courses', text: 'Every course is organised into units and lessons, so you always know what comes next.' },
  { icon: PlayCircle, title: 'Protected video lessons', text: 'Watch in a focused player with fullscreen and rotate-to-fullscreen on phones.' },
  { icon: MonitorSmartphone, title: 'Web and Android', text: 'Learn on a laptop at home or on your phone on the bus — same account, same courses.' },
  { icon: Landmark, title: 'Pay by bank slip', text: 'Deposit or transfer the fee, upload your slip, and get access as soon as it’s approved.' },
  { icon: ShieldCheck, title: 'Secure by design', text: 'Private payment slips, protected sessions and accounts that stay yours.' },
  { icon: Presentation, title: 'Built for teachers', text: 'Publish courses, organise units and add lessons in minutes.' },
];

const PREVIEW = [
  { id: 'a', title: 'Combined Mathematics', subject: 'Mathematics', grade: 'A/L' },
  { id: 'b', title: 'Physics', subject: 'Physics', grade: 'A/L' },
  { id: 'c', title: 'ICT', subject: 'ICT', grade: 'O/L' },
];

export default function Page() {
  const { user } = useAuth();
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-slate-50/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
              <GraduationCap className="h-[18px] w-[18px]" aria-hidden />
            </span>
            <span className="text-base font-semibold tracking-tight">LMS</span>
          </Link>
          <nav className="flex items-center gap-2">
            {user ? (
              <Link href={nextStepFor(user)} className={buttonClass('primary')}>
                Go to dashboard
              </Link>
            ) : (
              <>
                <Link href="/login" className={buttonClass('ghost')}>
                  Sign in
                </Link>
                <Link href="/register" className={buttonClass('primary', 'md', 'hidden sm:inline-flex')}>
                  Create account
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-14 sm:px-6 sm:pt-20 lg:grid-cols-[minmax(0,1fr)_28rem] lg:pt-24">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-100 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
              <BadgeCheck className="h-3.5 w-3.5" aria-hidden />
              O/L and A/L courses, in Sinhala, Tamil and English
            </span>
            <h1 className="mt-5 max-w-2xl text-4xl font-semibold leading-[1.1] tracking-tight text-slate-900 sm:text-5xl">
              Learn from Sri Lanka&apos;s best teachers.
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-600">
              Structured video lessons and study materials, on the web and on your Android phone.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              {user ? (
                <Link href={nextStepFor(user)} className={buttonClass('primary', 'lg')}>
                  Continue to your dashboard
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              ) : (
                <>
                  <Link href="/register" className={buttonClass('primary', 'lg')}>
                    Get started
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                  <Link href="/register" className={buttonClass('secondary', 'lg')}>
                    I&apos;m a teacher
                  </Link>
                </>
              )}
            </div>
          </div>

          {/* Illustrative course stack */}
          <div aria-hidden className="relative hidden sm:block">
            <div className="absolute -inset-6 rounded-[2rem] bg-gradient-to-br from-brand-100/70 via-slate-100 to-transparent" />
            <div className="relative space-y-3">
              {PREVIEW.map((c, i) => (
                <div
                  key={c.id}
                  className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-3 shadow-card"
                  style={{ marginLeft: `${i * 1.5}rem`, marginRight: `${(2 - i) * 1.5}rem` }}
                >
                  <CourseCover id={c.id} title={c.title} subject={c.subject} grade={c.grade} size="sm" className="h-16 w-24 shrink-0 rounded-lg" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">{c.grade}</p>
                    <p className="truncate text-sm font-semibold">{c.title}</p>
                    <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100">
                      <div className="h-1.5 rounded-full bg-brand-600" style={{ width: `${[68, 42, 85][i]}%` }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="border-t border-slate-200/70 bg-white">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-brand-600">Why learners choose us</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Everything you need to learn, in one place</h2>
            </div>
            <div className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map(({ icon: Icon, title, text }) => (
                <div key={title}>
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-600 ring-1 ring-inset ring-brand-100">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <h3 className="mt-4 text-[15px] font-semibold">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        {!user && (
          <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <div className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-brand-700 px-6 py-10 text-white shadow-raised sm:px-10 md:flex-row md:items-center">
              <div>
                <h2 className="text-2xl font-semibold tracking-tight">Ready to start learning?</h2>
                <p className="mt-2 text-white/75">Create a free account and browse every course.</p>
              </div>
              <Link href="/register" className={buttonClass('secondary', 'lg', 'border-transparent')}>
                Create your account
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-slate-200/70">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>© {new Date().getFullYear()} LMS</p>
          <p>Built for Sri Lankan learners</p>
        </div>
      </footer>
    </div>
  );
}

import { GraduationCap, MonitorSmartphone, PlayCircle, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

const POINTS = [
  { icon: PlayCircle, title: 'Video lessons by unit', text: 'Structured subjects from experienced Sri Lankan teachers.' },
  { icon: MonitorSmartphone, title: 'Web and Android', text: 'Pick up where you left off on any device.' },
  { icon: ShieldCheck, title: 'Simple, secure payments', text: 'Pay by bank slip and get access once it’s approved.' },
];

// Sign-in / sign-up / password pages.
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Brand panel (desktop) */}
      <aside className="relative hidden w-[44%] max-w-xl flex-col justify-between overflow-hidden bg-brand-700 p-10 text-white lg:flex xl:p-12">
        <svg aria-hidden className="pointer-events-none absolute -right-40 -top-40 h-[34rem] w-[34rem] text-white/[0.07]" viewBox="0 0 200 200" fill="none">
          {[90, 72, 54, 36].map((r) => (
            <circle key={r} cx="100" cy="100" r={r} stroke="currentColor" strokeWidth="1.2" />
          ))}
        </svg>
        <Link href="/" className="relative flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 ring-1 ring-white/20">
            <GraduationCap className="h-5 w-5" aria-hidden />
          </span>
          <span className="text-lg font-semibold tracking-tight">LMS</span>
        </Link>

        <div className="relative">
          <h2 className="max-w-sm text-3xl font-semibold leading-tight tracking-tight">
            Learn from Sri Lanka’s best teachers.
          </h2>
          <ul className="mt-10 space-y-6">
            {POINTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/10 ring-1 ring-white/15">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <div>
                  <p className="font-semibold">{title}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-white/70">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-white/55">© {new Date().getFullYear()} LMS · Built for Sri Lankan learners</p>
      </aside>

      {/* Form */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="px-5 py-5 lg:hidden">
          <Link href="/" className="inline-flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
              <GraduationCap className="h-[18px] w-[18px]" aria-hidden />
            </span>
            <span className="text-base font-semibold tracking-tight">LMS</span>
          </Link>
        </header>
        <main className="flex flex-1 items-start justify-center px-4 pb-16 pt-4 sm:items-center sm:px-6 sm:pt-0">
          <div className="w-full max-w-[26rem] animate-fade-in">{children}</div>
        </main>
      </div>
    </div>
  );
}

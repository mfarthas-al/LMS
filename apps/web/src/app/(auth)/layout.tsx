import { ArrowLeft, GraduationCap, MonitorSmartphone, PlayCircle, ShieldCheck } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { FloatingShapes } from '@/features/home/motion';

const POINTS = [
  { icon: PlayCircle, title: 'Video lessons by unit', text: 'Structured subjects from experienced Sri Lankan teachers.' },
  { icon: MonitorSmartphone, title: 'Web and Android', text: 'Pick up where you left off on any device.' },
  { icon: ShieldCheck, title: 'Simple, secure payments', text: 'Pay by bank slip and get access once it’s approved.' },
];

// Sign-in / sign-up / password pages, in the home page style: sky paper, an ocean panel with the
// 3D books, and the form on a large white card.
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-screen gap-4 overflow-x-clip bg-[var(--sky)] p-3 sm:p-4">
      <FloatingShapes variant="page" />

      {/* Brand panel (desktop) */}
      <aside className="relative z-10 hidden w-[42%] max-w-xl flex-col justify-between overflow-hidden rounded-[2rem] bg-brand-600 p-10 text-white lg:flex xl:p-12">
        <span aria-hidden className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full border-[26px] border-white/[0.07] motion-safe:animate-drift-slow" />
        <span aria-hidden className="pointer-events-none absolute right-10 top-24 h-4 w-12 -rotate-[25deg] rounded-full bg-coral/90 motion-safe:animate-drift" />
        <Link href="/" className="relative flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-brand-600">
            <GraduationCap className="h-5 w-5" aria-hidden />
          </span>
          <span className="text-lg font-bold tracking-tight">LMS</span>
        </Link>

        <div className="relative">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-white/80">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-coral" />
            O/L and A/L · Sinhala · Tamil · English
          </p>
          <h2 className="mt-4 max-w-sm text-[2.1rem] leading-[1.05] xl:text-[2.6rem] tracking-[-0.035em] text-white">
            Learn from Sri Lanka’s <span className="underline decoration-coral decoration-[0.1em] underline-offset-[0.12em]">best teachers</span>.
          </h2>
          <div aria-hidden className="relative my-8 w-44">
            <Image
              src="/home/hero-books.webp"
              alt=""
              width={900}
              height={757}
              priority
              sizes="11rem"
              className="w-full drop-shadow-[0_24px_24px_rgb(0_0_0/0.35)] motion-safe:animate-float"
            />
            <Image
              src="/home/play-bubble.webp"
              alt=""
              width={320}
              height={240}
              sizes="4rem"
              className="absolute -left-4 -top-3 w-14 -rotate-12 drop-shadow-lg motion-safe:animate-drift"
            />
          </div>
          <ul className="space-y-5">
            {POINTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/15">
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
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-4 px-2 py-3 lg:justify-end">
          <Link href="/" className="inline-flex items-center gap-2 lg:hidden">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-white">
              <GraduationCap className="h-[17px] w-[17px]" aria-hidden />
            </span>
            <span className="text-base font-bold tracking-tight text-brand-600">LMS</span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-medium text-brand-600 shadow-sm ring-1 ring-brand-600/10 transition hover:bg-white/80 hover:text-brand-700"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Back to home
          </Link>
        </header>
        <main className="flex flex-1 items-start justify-center pb-16 pt-4 sm:items-center sm:pt-0">
          <div className="w-full max-w-[28rem] motion-safe:animate-rise">{children}</div>
        </main>
      </div>
    </div>
  );
}

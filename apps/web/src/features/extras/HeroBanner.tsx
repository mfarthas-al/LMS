import Image from 'next/image';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Dashboard welcome banner in the home page style: a large white card with floating shapes, an
 * ocean pill label, a big bold heading, and an ocean art panel with the 3D books on the right.
 */
export function HeroBanner({
  title,
  subtitle,
  eyebrow,
  actions,
  illustration = true,
  className,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  eyebrow?: ReactNode;
  actions?: ReactNode;
  illustration?: boolean;
  className?: string;
}) {
  return (
    <section className={cn('grid gap-4', illustration && 'md:grid-cols-[minmax(0,1fr)_15rem]', className)}>
      <div className="relative isolate overflow-hidden rounded-[2rem] bg-brand-600 px-6 py-9 text-white sm:px-10 sm:py-11">
        <span aria-hidden className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full border-[20px] border-white/[0.07] motion-safe:animate-drift-slow" />
        <span aria-hidden className="pointer-events-none absolute right-24 top-10 h-6 w-6 rounded-full border-[5px] border-coral/70 motion-safe:animate-drift-slow" />
        <span aria-hidden className="pointer-events-none absolute bottom-8 right-10 h-4 w-12 -rotate-[25deg] rounded-full bg-coral/90 motion-safe:animate-drift" />
        <div className="relative z-10">
          {eyebrow && (
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white ring-1 ring-inset ring-white/20">
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-coral" />
              {eyebrow}
            </span>
          )}
          <h1 className="mt-5 max-w-2xl text-[2.1rem] leading-[1.06] tracking-[-0.035em] text-white sm:text-[2.8rem]">{title}</h1>
          {subtitle && <p className="mt-4 max-w-lg text-[17px] leading-relaxed text-white/80">{subtitle}</p>}
          {actions && <div className="mt-7 flex flex-wrap gap-3">{actions}</div>}
        </div>
      </div>
      {illustration && (
        <div aria-hidden className="group relative hidden items-center justify-center overflow-hidden rounded-[2rem] bg-[var(--sky-2)] md:flex">
          <span className="absolute -right-10 -top-10 h-36 w-36 rounded-full border-[16px] border-white/60" />
          <span className="absolute bottom-6 left-6 h-3 w-10 -rotate-12 rounded-full bg-coral/90 motion-safe:animate-drift" />
          <div className="relative w-full max-w-[11.5rem] transition duration-500 group-hover:-rotate-2 group-hover:scale-[1.03]">
            <Image
              src="/home/hero-books.webp"
              alt=""
              width={900}
              height={757}
              priority
              sizes="12rem"
              className="relative z-10 w-full drop-shadow-[0_24px_24px_rgb(0_0_0/0.35)] motion-safe:animate-float"
            />
            <Image
              src="/home/play-bubble.webp"
              alt=""
              width={320}
              height={240}
              sizes="4rem"
              className="absolute -left-3 -top-3 z-20 w-14 -rotate-12 drop-shadow-lg motion-safe:animate-drift"
            />
            <Image
              src="/home/notebook.webp"
              alt=""
              width={360}
              height={241}
              sizes="5rem"
              className="absolute -bottom-3 -right-4 z-20 w-16 rotate-6 drop-shadow-lg motion-safe:animate-drift-slow"
            />
          </div>
        </div>
      )}
    </section>
  );
}

/** Banner buttons: coral for the main action, white outline for the second one. */
export const heroButton = {
  primary:
    'inline-flex h-12 items-center gap-2 rounded-full bg-coral px-6 text-sm font-semibold text-white shadow-coral transition hover:brightness-105 active:scale-[0.98]',
  secondary:
    'inline-flex h-12 items-center gap-2 rounded-full bg-white/10 px-6 text-sm font-semibold text-white ring-1 ring-inset ring-white/30 transition hover:bg-white/20 active:scale-[0.98]',
};

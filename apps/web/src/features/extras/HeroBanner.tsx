import Image from 'next/image';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Signature gradient banner (light sky blue → deep blue) with optional 3D illustration. */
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
    <section className={cn('relative isolate overflow-hidden rounded-3xl bg-hero text-white shadow-raised', className)}>
      {/* Decorative rings and sparkles */}
      <svg aria-hidden className="pointer-events-none absolute -left-16 -top-24 -z-10 h-72 w-72 text-white/15" viewBox="0 0 200 200" fill="none">
        <circle cx="100" cy="100" r="90" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="100" cy="100" r="60" stroke="currentColor" strokeWidth="1" />
      </svg>
      <svg aria-hidden className="pointer-events-none absolute right-[30%] top-6 -z-10 h-10 w-10 text-white/40" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 0l2.6 9.4L24 12l-9.4 2.6L12 24l-2.6-9.4L0 12l9.4-2.6z" />
      </svg>
      <svg aria-hidden className="pointer-events-none absolute right-[24%] top-20 -z-10 h-5 w-5 text-white/30" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 0l2.6 9.4L24 12l-9.4 2.6L12 24l-2.6-9.4L0 12l9.4-2.6z" />
      </svg>
      <div className="pointer-events-none absolute -bottom-24 right-10 -z-10 h-64 w-64 rounded-full bg-sky-300/25 blur-3xl" aria-hidden />

      <div className="flex min-h-[12rem] items-center gap-6 px-6 py-8 sm:px-10">
        <div className="min-w-0 flex-1">
          {eyebrow && <p className="mb-2 text-xs font-semibold uppercase tracking-[0.1em] text-white/70">{eyebrow}</p>}
          <h1 className="text-2xl font-bold leading-tight tracking-tight text-white sm:text-[2rem]">{title}</h1>
          {subtitle && <p className="mt-2 max-w-lg text-[15px] text-white/85">{subtitle}</p>}
          {actions && <div className="mt-6 flex flex-wrap gap-3">{actions}</div>}
        </div>
        {illustration && (
          <div className="relative -my-8 hidden w-56 shrink-0 self-end md:block lg:w-64">
            <Image
              src="/illustrations/student-studying.webp"
              alt=""
              width={720}
              height={675}
              priority
              className="animate-float drop-shadow-[0_18px_24px_rgba(15,30,80,0.35)]"
            />
          </div>
        )}
      </div>
    </section>
  );
}

/** Button styles for use on the gradient banner. */
export const heroButton = {
  primary:
    'inline-flex h-11 items-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-brand-700 shadow-raised transition hover:bg-brand-50',
  secondary:
    'inline-flex h-11 items-center gap-2 rounded-xl bg-white/15 px-5 text-sm font-semibold text-white ring-1 ring-inset ring-white/30 backdrop-blur transition hover:bg-white/25',
};

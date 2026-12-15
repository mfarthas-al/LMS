'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** True once the element has scrolled into view (then stays true). */
function useInView<T extends Element>(margin = '0px 0px -10% 0px') {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    if (typeof IntersectionObserver === 'undefined') return setSeen(true);
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { rootMargin: margin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [seen, margin]);
  return { ref, seen };
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Fades and lifts its content in when it scrolls into view. Content is visible without JS and for
 * people who turned on "reduce motion" (the motion-safe: variant only animates for everyone else).
 */
export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  const { ref, seen } = useInView<HTMLDivElement>();
  const [ready, setReady] = useState(false);
  // Only hide-before-reveal after hydration, so server HTML is never invisible.
  useEffect(() => setReady(true), []);
  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={cn(
        'motion-safe:transition motion-safe:duration-700 motion-safe:ease-[cubic-bezier(0.2,0.7,0.2,1)]',
        ready && !seen && 'motion-safe:translate-y-6 motion-safe:opacity-0',
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Counts from 0 up to `value` the first time it is seen. */
export function CountUp({ value, duration = 1400 }: { value: number; duration?: number }) {
  const { ref, seen } = useInView<HTMLSpanElement>();
  const [n, setN] = useState(value);
  const started = useRef(false);

  useEffect(() => {
    if (!seen || started.current) return;
    started.current = true;
    if (prefersReducedMotion() || value === 0) return setN(value);
    let frame = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / duration);
      setN(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    setN(0);
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [seen, value, duration]);

  return <span ref={ref}>{n.toLocaleString('en-LK')}</span>;
}

/** Decorative floating shapes (rings, plus signs, pills, half circles) in the page palette. */
export function FloatingShapes({ variant }: { variant: 'hero' | 'cta' | 'page' }) {
  if (variant === 'cta') {
    return (
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <span className="absolute -right-20 -top-24 h-72 w-72 rounded-full border-[18px] border-white/10 motion-safe:animate-drift-slow" />
        <span className="absolute bottom-6 right-[38%] h-5 w-14 rotate-[-20deg] rounded-full bg-[var(--coral)] motion-safe:animate-drift" />
        <Plus className="absolute right-16 top-10 h-7 w-7 text-white/25 motion-safe:animate-spin-slow" />
      </div>
    );
  }
  if (variant === 'page') {
    // Soft shapes in the page background, outside the cards.
    return (
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-0 h-[60rem] overflow-hidden">
        <span className="absolute -left-16 top-40 h-40 w-40 rounded-full border-[14px] border-[color:color-mix(in_srgb,var(--coral)_25%,transparent)] motion-safe:animate-drift-slow" />
        <span className="absolute -right-10 top-[30rem] h-56 w-56 rounded-full border-[22px] border-[color:color-mix(in_srgb,var(--ocean)_10%,transparent)] motion-safe:animate-drift" />
        <Plus className="absolute left-[46%] top-[34rem] h-8 w-8 text-[color:color-mix(in_srgb,var(--coral)_40%,transparent)] motion-safe:animate-spin-slow" />
      </div>
    );
  }
  // Hero: the small coral accents sit over the text on phones, so they only show from sm up.
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <span className="absolute -right-16 -top-16 h-56 w-56 rounded-full border-[20px] border-[color:color-mix(in_srgb,var(--ocean)_7%,transparent)] motion-safe:animate-drift-slow" />
      <span className="absolute -bottom-10 right-24 h-24 w-48 rounded-t-full bg-[var(--sky)] motion-safe:animate-drift" />
      <span className="absolute hidden sm:block right-10 top-1/2 h-4 w-12 rotate-[-25deg] rounded-full bg-[color:color-mix(in_srgb,var(--coral)_80%,transparent)] motion-safe:animate-drift" />
      <span className="absolute hidden sm:block right-40 top-10 h-6 w-6 rounded-full border-[5px] border-[color:color-mix(in_srgb,var(--coral)_70%,transparent)] motion-safe:animate-drift-slow" />
      <Plus className="absolute bottom-24 right-8 h-6 w-6 text-[color:color-mix(in_srgb,var(--ocean)_20%,transparent)] motion-safe:animate-spin-slow" />
    </div>
  );
}

function Plus({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={5} strokeLinecap="round">
      <path d="M12 3v18M3 12h18" />
    </svg>
  );
}

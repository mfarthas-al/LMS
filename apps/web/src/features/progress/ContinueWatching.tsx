'use client';

import type { ContinueWatchingItem } from '@lms/shared';
import { PlayCircle } from 'lucide-react';
import Link from 'next/link';
import { Reveal } from '@/features/home/motion';
import { formatClock, ProgressBar } from './progress';

/**
 * "Continue watching" on the student dashboard: lessons started but not finished (under 90%),
 * most recent first. Opening one resumes where the student stopped. Hidden when there are none.
 */
export function ContinueWatching({ items }: { items: ContinueWatchingItem[] | null }) {
  if (!items || items.length === 0) return null;
  return (
    <section aria-labelledby="continue-watching">
      <div className="mb-4">
        <p className="eyebrow">Pick up where you left off</p>
        <h2 id="continue-watching" className="mt-2 text-2xl tracking-[-0.03em]">
          Continue watching
        </h2>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
        {items.map((item, i) => {
          const at = formatClock(item.positionSeconds);
          const length = formatClock(item.durationSeconds);
          return (
            <li key={item.lessonId}>
              <Reveal delay={i * 60}>
                <Link
                  href={`/student/learn/${item.lessonId}`}
                  className="group flex h-full flex-col rounded-[2rem] bg-white p-6 ring-1 ring-black/[0.05] transition hover:-translate-y-0.5 hover:shadow-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
                >
                  <p className="eyebrow truncate">{item.courseTitle}</p>
                  <h3 className="mt-3 line-clamp-2 text-lg leading-snug tracking-tight">{item.lessonTitle}</h3>
                  <p className="mt-0.5 truncate text-sm text-slate-500">{item.unitTitle}</p>
                  <div className="mt-auto pt-5">
                    <ProgressBar percent={item.percent} label={`${item.lessonTitle} progress`} />
                    <div className="mt-3 flex items-center justify-between gap-3">
                      <span className="text-xs tabular-nums text-slate-500">
                        {at && length ? `${at} of ${length}` : `${item.percent}% watched`}
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-coral px-3.5 py-1.5 text-sm font-semibold text-white shadow-coral transition group-hover:brightness-105">
                        <PlayCircle className="h-4 w-4" aria-hidden />
                        Resume
                      </span>
                    </div>
                  </div>
                </Link>
              </Reveal>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

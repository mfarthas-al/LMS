'use client';

import type { FeedLessonGroup, StudentFeed } from '@lms/shared';
import { ArrowRight, CalendarClock, ExternalLink, PlayCircle, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { seminarSoon, seminarWhen } from '@/features/announcements/seminar';
import { Reveal } from '@/features/home/motion';
import { communityApi } from '@/lib/api';
import { cn } from '@/lib/utils';

/**
 * "For you" on the student dashboard: upcoming seminars for the student's level / stream and
 * subjects with new lessons for their grade. Each card closes with ✕ (remembered on the server);
 * new-lesson cards also drop off by themselves after two weeks. Hidden when there's nothing.
 */
export function ForYou() {
  const [feed, setFeed] = useState<StudentFeed | null>(null);

  useEffect(() => {
    communityApi.feed().then(setFeed, () => setFeed({ seminars: [], newLessons: [] }));
  }, []);

  if (!feed || (feed.seminars.length === 0 && feed.newLessons.length === 0)) return null;

  function close(key: string) {
    setFeed((f) =>
      f && { seminars: f.seminars.filter((s) => s.key !== key), newLessons: f.newLessons.filter((g) => g.key !== key) },
    );
    void communityApi.dismissFeedCard(key).catch(() => undefined);
  }

  return (
    <section aria-labelledby="for-you">
      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <p className="eyebrow">For you</p>
          <h2 id="for-you" className="mt-2 text-2xl tracking-[-0.03em]">
            What’s new for your grade
          </h2>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
        {feed.seminars.map((s, i) => (
          <Reveal key={s.key} delay={i * 60}>
            <SeminarCard seminar={s} onClose={() => close(s.key)} />
          </Reveal>
        ))}
        {feed.newLessons.map((g, i) => (
          <Reveal key={g.key} delay={(feed.seminars.length + i) * 60}>
            <LessonsCard group={g} onClose={() => close(g.key)} />
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function CloseButton({ onClose, light }: { onClose: () => void; light?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClose}
      aria-label="Close"
      title="Close"
      className={cn(
        'absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full transition',
        light ? 'text-white/70 hover:bg-white/15 hover:text-white' : 'text-slate-400 hover:bg-black/[0.05] hover:text-slate-700',
      )}
    >
      <X className="h-4 w-4" aria-hidden />
    </button>
  );
}

function SeminarCard({ seminar, onClose }: { seminar: StudentFeed['seminars'][number]; onClose: () => void }) {
  const soon = seminarSoon(seminar.eventAt!);
  return (
    <article className="relative flex h-full flex-col overflow-hidden rounded-[2rem] bg-brand-600 p-6 text-white">
      <span aria-hidden className="pointer-events-none absolute -bottom-12 -right-12 h-40 w-40 rounded-full border-[18px] border-white/[0.07]" />
      <CloseButton onClose={onClose} light />
      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-white/80">
        <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-coral" />
        Seminar
        {soon && <span className="rounded-full bg-coral px-2 py-0.5 text-[11px] normal-case tracking-normal text-white">{soon}</span>}
      </p>
      <h3 className="mt-3 pr-6 text-xl leading-snug tracking-tight text-white">{seminar.title}</h3>
      <p className="mt-2 flex items-center gap-2 text-sm font-medium text-white/85">
        <CalendarClock className="h-4 w-4 shrink-0" aria-hidden />
        {seminarWhen(seminar.eventAt!)}
      </p>
      <p className="mt-1 text-sm text-white/65">by {seminar.author.name}</p>
      <div className="mt-auto flex flex-wrap gap-2 pt-5">
        {seminar.joinUrl && (
          <a
            href={seminar.joinUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full bg-coral px-4 py-2 text-sm font-semibold text-white shadow-coral transition hover:brightness-105"
          >
            Join
            <ExternalLink className="h-3.5 w-3.5" aria-hidden />
          </a>
        )}
        <Link
          href="/student/announcements"
          className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-white ring-1 ring-inset ring-white/25 transition hover:bg-white/20"
        >
          Details
        </Link>
      </div>
    </article>
  );
}

function LessonsCard({ group, onClose }: { group: FeedLessonGroup; onClose: () => void }) {
  const label = group.isNewSubject ? 'New subject' : group.total === 1 ? 'New lesson' : `${group.total} new lessons`;
  return (
    <article className="relative flex h-full flex-col rounded-[2rem] bg-white p-6 ring-1 ring-black/[0.05]">
      <CloseButton onClose={onClose} />
      <p className="eyebrow">{label}</p>
      <h3 className="mt-3 pr-6 text-lg leading-snug tracking-tight">{group.course.title}</h3>
      <p className="mt-0.5 text-sm text-slate-500">{group.course.teacherName}</p>
      <ul className="mt-4 space-y-1.5">
        {group.lessons.map((l) => (
          <li key={l.id}>
            <Link
              href={`/student/learn/${l.id}`}
              className="group flex items-center gap-2.5 rounded-xl px-2 py-1.5 text-sm text-slate-700 transition hover:bg-[var(--sky)]"
            >
              <PlayCircle className="h-4 w-4 shrink-0 text-coral" aria-hidden />
              <span className="shrink-0 font-semibold tabular-nums text-brand-600">{l.number}</span>
              <span className="truncate">{l.title}</span>
            </Link>
          </li>
        ))}
        {group.total > group.lessons.length && (
          <li className="px-2 text-xs text-slate-500">and {group.total - group.lessons.length} more</li>
        )}
      </ul>
      <div className="mt-auto pt-5">
        <Link
          href={`/student/courses/${group.course.id}`}
          className="inline-flex items-center gap-2 rounded-full bg-[var(--sky)] py-1.5 pl-4 pr-1.5 text-sm font-semibold text-brand-600 transition hover:bg-[var(--sky-2)]"
        >
          {group.owned ? 'Open subject' : 'See the subject'}
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-coral text-white">
            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </span>
        </Link>
      </div>
    </article>
  );
}

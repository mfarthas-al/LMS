import { formatLkr, LEVEL_LABEL, MEDIUM_LABEL, STREAM_LABEL, type CatalogCourseDetail } from '@lms/shared';
import { Clock3, Languages, Layers, Lock, PlayCircle } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CourseCover } from '@/features/courses/components/CourseCover';
import { getPublicCourse } from '@/features/home/data';
import { MarketingShell } from '@/features/home/HomePage';
import { StudentRedirect } from '@/features/public/StudentRedirect';

type Props = { params: Promise<{ courseId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const course = await getPublicCourse((await params).courseId);
  if (!course || course === 'missing') return { title: 'Subject' };
  const description = `${course.title} by ${course.teacher.name}: ${course.units.length} units, ${lessonCount(course)} lessons.`;
  return { title: course.title, description, openGraph: { title: course.title, description } };
}

function lessonCount(c: CatalogCourseDetail) {
  return c.units.reduce((n, u) => n + u.lessons.length, 0);
}

/** "1 hr 56 mins" (same wording as the student pages; their helper is browser-only). */
function formatDuration(seconds: number | null | undefined) {
  if (!seconds) return null;
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  return [h && `${h} hr${h === 1 ? '' : 's'}`, m && `${m} min${m === 1 ? '' : 's'}`].filter(Boolean).join(' ') || '< 1 min';
}

function clock(seconds: number | null) {
  if (!seconds) return null;
  const m = Math.floor(seconds / 60);
  return `${m}:${String(seconds % 60).padStart(2, '0')}`;
}

/**
 * Signed-out subject page: outline, free previews and prices, so visitors can decide before signing
 * up. Buying and watching need an account; the buttons come back to the student's own subject page.
 */
export default async function Page({ params }: Props) {
  const { courseId } = await params;
  const course = await getPublicCourse(courseId);
  if (course === 'missing') notFound();

  const studentUrl = `/student/courses/${courseId}`;
  const signUp = `/register?next=${encodeURIComponent(studentUrl)}`;
  const signIn = `/login?next=${encodeURIComponent(studentUrl)}`;

  if (!course) {
    return (
      <MarketingShell>
        <StudentRedirect to={studentUrl} />
        <p className="rounded-[1.5rem] bg-white px-6 py-10 text-center text-slate-600 ring-1 ring-black/[0.05]">
          This subject couldn’t be loaded just now.{' '}
          <Link href={`/courses/${courseId}`} className="font-semibold text-[var(--ocean)] underline underline-offset-4">
            Try again
          </Link>
        </p>
      </MarketingShell>
    );
  }

  const paid = course.units.filter((u) => u.priceCents > 0);
  const free = paid.length === 0;
  const saving = course.unitsTotalCents - course.priceCents;
  const previews = course.units.flatMap((u) => u.lessons).filter((l) => l.isFreePreview && l.hasVideo).length;
  const length = formatDuration(course.durationSeconds);
  // The title already says the level and year ("Physics · A/L 2027 · English"); add the stream.
  const where = course.stream ? [`${LEVEL_LABEL.AL} ${STREAM_LABEL[course.stream]}`] : [];

  return (
    <MarketingShell>
      <StudentRedirect to={studentUrl} />
      <Link href="/courses" className="text-sm font-medium text-slate-600 hover:text-[var(--ocean)]">
        ← All subjects
      </Link>

      <div className="mt-5 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section className="min-w-0">
          <div className="overflow-hidden rounded-[1.75rem] bg-white ring-1 ring-black/[0.05]">
            <CourseCover id={course.id} title={course.title} subject={course.subject} grade={course.grade} className="aspect-[16/6]" />
            <div className="p-6 sm:p-8">
              {where.length > 0 && <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">{where.join(' · ')}</p>}
              <h1 className="mt-2 text-2xl font-bold leading-tight tracking-[-0.02em] sm:text-3xl">{course.title}</h1>
              <p className="mt-2 text-slate-600">by {course.teacher.name}</p>
              {course.description && <p className="mt-4 max-w-2xl whitespace-pre-line leading-relaxed text-slate-700">{course.description}</p>}
              <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 border-t border-black/[0.06] pt-5 text-sm text-slate-700">
                <li className="flex items-center gap-1.5">
                  <Layers className="h-4 w-4 text-slate-400" aria-hidden /> {course.units.length} {course.units.length === 1 ? 'unit' : 'units'}
                </li>
                <li className="flex items-center gap-1.5">
                  <PlayCircle className="h-4 w-4 text-slate-400" aria-hidden /> {lessonCount(course)} lessons
                </li>
                {length && (
                  <li className="flex items-center gap-1.5">
                    <Clock3 className="h-4 w-4 text-slate-400" aria-hidden /> {length}
                  </li>
                )}
                {course.medium && (
                  <li className="flex items-center gap-1.5">
                    <Languages className="h-4 w-4 text-slate-400" aria-hidden /> {MEDIUM_LABEL[course.medium]} medium
                  </li>
                )}
              </ul>
            </div>
          </div>

          <h2 className="mt-10 text-xl font-bold tracking-[-0.02em]">What’s inside</h2>
          <ol className="mt-4 space-y-4">
            {course.units.map((u) => (
              <li key={u.id} className="overflow-hidden rounded-[1.5rem] bg-white ring-1 ring-black/[0.05]">
                <div className="flex items-center gap-3 border-b border-black/[0.06] px-5 py-4">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--sky)] text-sm font-bold">{u.number}</span>
                  <p className="min-w-0 flex-1 font-semibold">{u.title}</p>
                  <span className="shrink-0 text-sm font-semibold">{u.priceCents === 0 ? 'Free' : formatLkr(u.priceCents)}</span>
                </div>
                <ul className="divide-y divide-black/[0.05]">
                  {u.lessons.map((l) => {
                    const preview = l.isFreePreview && l.hasVideo;
                    const openToAll = preview || (u.priceCents === 0 && l.hasVideo);
                    return (
                      <li key={l.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                        {openToAll ? (
                          <PlayCircle className="h-4 w-4 shrink-0 text-[var(--coral)]" aria-hidden />
                        ) : (
                          <Lock className="h-4 w-4 shrink-0 text-slate-300" aria-hidden />
                        )}
                        <span className="min-w-0 flex-1 truncate">{l.title}</span>
                        {!l.hasVideo && <span className="shrink-0 text-xs text-slate-500">Coming soon</span>}
                        {openToAll && (
                          <Link
                            href={`/register?next=${encodeURIComponent(`/student/learn/${l.id}`)}`}
                            className="shrink-0 rounded-full bg-[var(--sky)] px-2.5 py-1 text-xs font-semibold text-[var(--ocean)] hover:brightness-95"
                          >
                            {preview ? 'Free preview' : 'Watch free'}
                          </Link>
                        )}
                        {clock(l.durationSeconds) && <span className="shrink-0 text-xs tabular-nums text-slate-500">{clock(l.durationSeconds)}</span>}
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ol>
        </section>

        <aside className="rounded-[1.75rem] bg-white p-6 ring-1 ring-black/[0.05] lg:sticky lg:top-24">
          {free ? (
            <>
              <p className="text-3xl font-bold tracking-tight">Free</p>
              <p className="mt-1 text-sm text-slate-600">Every lesson is free with an account.</p>
            </>
          ) : (
            <>
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">All {paid.length} paid units</p>
              <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
                <p className="text-3xl font-bold tracking-tight">{formatLkr(course.priceCents)}</p>
                {saving > 0 && <p className="text-sm text-slate-400 line-through">{formatLkr(course.unitsTotalCents)}</p>}
              </div>
              <p className="mt-1 text-sm text-slate-600">
                {saving > 0 ? `Save ${formatLkr(saving)} by buying them together` : 'Or buy units one at a time'}
              </p>
            </>
          )}
          {previews > 0 && (
            <p className="mt-3 text-sm text-slate-600">
              {previews} free preview {previews === 1 ? 'lesson' : 'lessons'} to try first.
            </p>
          )}
          <Link href={signUp} className="mt-6 block rounded-full bg-[var(--coral)] px-5 py-3 text-center text-sm font-semibold text-white transition hover:brightness-105">
            {free ? 'Create a free account to watch' : 'Create a free account to buy'}
          </Link>
          <Link href={signIn} className="mt-2 block rounded-full px-5 py-3 text-center text-sm font-semibold text-[var(--ocean)] ring-1 ring-black/[0.08] transition hover:ring-black/20">
            I already have an account
          </Link>
          <p className="mt-4 text-xs leading-relaxed text-slate-500">Pay by bank deposit or transfer and upload your slip. Units unlock once it’s checked, usually within a day.</p>
        </aside>
      </div>
    </MarketingShell>
  );
}

'use client';

import { formatLkr, MEDIUM_LABEL, type CatalogCourseDetail } from '@lms/shared';
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Eye,
  GraduationCap,
  Languages,
  Layers,
  Lock,
  MapPin,
  PlayCircle,
  Printer,
  ShieldCheck,
  Star,
} from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Alert, Avatar, Badge, Button, buttonClass, Skeleton } from '@/components/ui';
import { ViewerBadge } from '@/features/courses/components/CatalogCard';
import { formatDuration } from '@/features/extras/widgets';
import { countDone, formatClock, ProgressBar } from '@/features/progress/progress';
import { CourseCover } from '@/features/courses/components/CourseCover';
import { enrollApi } from '@/lib/api';
import { apiErrors } from '@/lib/forms';
import { cn } from '@/lib/utils';

const backLink = (
  <Link
    href="/student/courses"
    className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-slate-900"
  >
    <ArrowLeft className="h-4 w-4" aria-hidden />
    Browse subjects
  </Link>
);

export default function Page() {
  const { courseId } = useParams<{ courseId: string }>();
  const router = useRouter();
  const [course, setCourse] = useState<CatalogCourseDetail | null>(null);
  const [error, setError] = useState('');
  const [enrolling, setEnrolling] = useState(false);

  useEffect(() => {
    enrollApi.course(courseId).then(setCourse, (err) => setError(apiErrors(err).message));
  }, [courseId]);

  if (error && !course) {
    return (
      <div className="space-y-4">
        {backLink}
        <Alert>{error}</Alert>
      </div>
    );
  }
  if (!course) {
    return (
      <div className="space-y-6" role="status" aria-label="Loading">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-52 rounded-2xl" />
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    );
  }

  const v = course.viewer;
  const free = course.priceCents === 0;
  const enrolled = v.status === 'enrolled';
  const ownsSome = v.ownedUnitCount > 0;
  // "Buy all" covers the paid units the student doesn't have yet.
  const remaining = course.units.filter((u) => u.viewer.status !== 'owned' && u.priceCents > 0);
  const remainingCents = remaining.reduce((n, u) => n + u.priceCents, 0);
  const saving = remainingCents - v.buyAllCents;
  const lessonCount = course.units.reduce((n, u) => n + u.lessons.length, 0);
  const previewCount = course.units.reduce((n, u) => n + u.lessons.filter((l) => l.isFreePreview).length, 0);
  const ownsUnit = (u: (typeof course.units)[number]) => enrolled || u.viewer.status === 'owned';
  // Progress counts the video lessons in the units the student has.
  const watchable = course.units.filter(ownsUnit).flatMap((u) => u.lessons.filter((l) => l.hasVideo));
  const watchedCount = countDone(watchable);
  const totalLength = formatDuration(course.durationSeconds);

  async function enrollFree() {
    setEnrolling(true);
    setError('');
    try {
      const updated = await enrollApi.enrollFree(courseId);
      setCourse(updated);
      if (updated.viewer.firstLessonId) router.push(`/student/learn/${updated.viewer.firstLessonId}`);
    } catch (err) {
      setError(apiErrors(err).message);
    } finally {
      setEnrolling(false);
    }
  }

  return (
    <div className="space-y-8">
      {backLink}

      {/* Hero */}
      <section className="overflow-hidden surface">
        <div className="grid xl:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-2">
              {course.subject && <Badge tone="brand">{course.subject}</Badge>}
              {course.grade && <Badge>{course.grade}</Badge>}
              <ViewerBadge course={course} />
            </div>
            <h1 className="mt-4 text-2xl font-semibold leading-tight sm:text-3xl">{course.title}</h1>
            {course.description && (
              <p className="mt-3 max-w-2xl whitespace-pre-line text-[15px] leading-relaxed text-slate-600">
                {course.description}
              </p>
            )}
            <div className="mt-6 flex items-center gap-3">
              <Avatar name={course.teacher.name} />
              <div>
                <p className="text-xs text-slate-500">Instructor</p>
                <p className="text-sm font-semibold">{course.teacher.name}</p>
              </div>
            </div>
            <dl className="mt-6 flex flex-wrap gap-x-6 gap-y-3 border-t border-slate-200/70 pt-5 text-sm">
              <Meta icon={Layers} label={`${course.units.length} unit${course.units.length === 1 ? '' : 's'}`} />
              <Meta icon={PlayCircle} label={`${lessonCount} lesson${lessonCount === 1 ? '' : 's'}`} />
              {totalLength && <Meta icon={Clock3} label={totalLength} />}
              {course.medium && <Meta icon={Languages} label={`${MEDIUM_LABEL[course.medium]} medium`} />}
              {previewCount > 0 && !enrolled && (
                <Meta icon={Eye} label={`${previewCount} free preview${previewCount === 1 ? '' : 's'}`} />
              )}
            </dl>
            {watchable.length > 0 && (
              <div className="mt-5 max-w-md">
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-700">
                    {watchedCount === watchable.length
                      ? 'All lessons watched'
                      : `${watchedCount} of ${watchable.length} lesson${watchable.length === 1 ? '' : 's'} watched`}
                  </span>
                  <span className="font-semibold tabular-nums text-slate-500">
                    {Math.round((watchedCount / watchable.length) * 100)}%
                  </span>
                </div>
                <ProgressBar percent={(watchedCount / watchable.length) * 100} label="Subject progress" />
              </div>
            )}
          </div>
          <CourseCover
            id={course.id}
            title={course.title}
            subject={course.subject}
            grade={course.grade}
            size="lg"
            className="hidden min-h-full xl:block"
          />
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,1fr)_22rem]">
        {/* Modules */}
        <section className="min-w-0">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold">Units</h2>
              <p className="mt-0.5 text-sm text-slate-500">
                {course.units.length} unit{course.units.length === 1 ? '' : 's'} · {lessonCount} lesson
                {lessonCount === 1 ? '' : 's'}
              </p>
            </div>
          </div>
          <ol className="space-y-4">
            {course.units.map((u, ui) => (
              <li key={u.id} className="overflow-hidden surface">
                <div className="flex items-center gap-3 border-b border-slate-200/70 bg-slate-50/60 px-5 py-3.5">
                  <span className="flex h-7 shrink-0 items-center justify-center rounded-lg bg-white px-2 text-xs font-semibold text-slate-600 ring-1 ring-inset ring-slate-200">
                    Unit {ui + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{u.title}</p>
                  </div>
                  <UnitSummary lessons={u.lessons} owned={ownsUnit(u)} />
                  <UnitAction courseId={course.id} unit={u} />
                </div>
                {u.viewer.status === 'rejected' && (
                  <p className="border-b border-slate-200/70 bg-amber-50 px-5 py-2 text-xs text-amber-800">
                    Your slip for this unit was rejected{u.viewer.rejectReason ? `: ${u.viewer.rejectReason}` : '.'} You can upload a new one.
                  </p>
                )}
                {u.hasHandout && (
                  <HandoutStrip
                    courseId={course.id}
                    unit={u}
                    owned={enrolled || u.viewer.status === 'owned'}
                    onChange={(handout) =>
                      setCourse((c) => c && { ...c, units: c.units.map((x) => (x.id === u.id ? { ...x, viewer: { ...x.viewer, handout } } : x)) })
                    }
                  />
                )}
                <ul className="divide-y divide-slate-200/60">
                  {u.lessons.map((l, li) => {
                    const owned = enrolled || u.viewer.status === 'owned';
                    const open = l.hasVideo && (owned || l.isFreePreview);
                    const state = !l.hasVideo
                      ? 'soon'
                      : open
                        ? l.progress?.completed
                          ? 'done'
                          : l.isFreePreview && !owned
                            ? 'preview'
                            : 'open'
                        : 'locked';
                    const partial = l.progress && !l.progress.completed && l.progress.percent > 0 ? l.progress.percent : 0;
                    const row = (
                      <>
                        <span className="w-7 shrink-0 text-xs font-semibold tabular-nums text-slate-400">
                          {ui + 1}.{li + 1}
                        </span>
                        <LessonIcon state={state} />
                        <span className="min-w-0 flex-1">
                          <span
                            className={cn(
                              'block truncate text-sm',
                              state === 'locked' || state === 'soon' ? 'text-slate-500' : 'font-medium text-slate-900',
                            )}
                          >
                            {l.title}
                          </span>
                          {partial > 0 && (
                            <span className="mt-1 flex max-w-[14rem] items-center gap-2">
                              <ProgressBar percent={partial} label={`${l.title} progress`} className="h-1" />
                              <span className="shrink-0 text-[11px] font-semibold tabular-nums text-coral-600">{partial}%</span>
                            </span>
                          )}
                        </span>
                        {state === 'preview' && <Badge tone="brand">Free preview</Badge>}
                        {state === 'soon' && <span className="text-xs text-slate-400">Coming soon</span>}
                        {l.hasVideo && formatClock(l.durationSeconds) && (
                          <span className="shrink-0 text-xs tabular-nums text-slate-400">{formatClock(l.durationSeconds)}</span>
                        )}
                      </>
                    );
                    return (
                      <li key={l.id}>
                        {open ? (
                          <Link
                            href={`/student/learn/${l.id}`}
                            className="group flex items-center gap-3 px-5 py-3 transition hover:bg-slate-50/80"
                          >
                            {row}
                          </Link>
                        ) : (
                          <div className="flex items-center gap-3 px-5 py-3">{row}</div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ol>

          {/* Ratings & reviews (stored once the reviews API exists) */}
          <div className="mt-10 surface p-6">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
              <div className="text-center sm:w-40 sm:border-r sm:border-slate-200/70 sm:pr-6">
                <p className="text-4xl font-bold tracking-tight text-slate-300">–</p>
                <div className="mt-1 flex justify-center gap-0.5" aria-hidden>
                  {[0, 1, 2, 3, 4].map((i) => (
                    <Star key={i} className="h-4 w-4 text-slate-200" />
                  ))}
                </div>
                <p className="mt-1 text-xs text-slate-500">No ratings yet</p>
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-base font-semibold">Ratings &amp; reviews</h2>
                <p className="mt-1 text-sm text-slate-500">
                  {enrolled
                    ? 'Reviews from students will appear here. You’ll be able to rate this subject soon.'
                    : 'Reviews from enrolled students will appear here.'}
                </p>
                {enrolled && (
                  <Button variant="secondary" size="sm" icon={Star} className="mt-4" disabled>
                    Write a review · coming soon
                  </Button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Enrolment card */}
        <aside className="space-y-4 xl:sticky xl:top-8">
          <div className="surface p-6">
            {enrolled ? (
              <div className="flex items-center gap-2 text-emerald-700">
                <CheckCircle2 className="h-5 w-5" aria-hidden />
                <p className="text-lg font-bold tracking-tight text-brand-600">You have every unit</p>
              </div>
            ) : free ? (
              <>
                <p className="text-3xl font-semibold tracking-tight">Free</p>
                <p className="mt-1 text-sm text-slate-500">Free subject · enroll instantly</p>
              </>
            ) : (
              <>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {ownsSome ? `Buy the other ${remaining.length} unit${remaining.length === 1 ? '' : 's'}` : `Buy all ${remaining.length} units`}
                </p>
                <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
                  <p className="text-3xl font-semibold tracking-tight">{formatLkr(v.buyAllCents)}</p>
                  {saving > 0 && <p className="text-sm text-slate-400 line-through">{formatLkr(remainingCents)}</p>}
                </div>
                <p className="mt-1 text-sm text-slate-500">
                  {saving > 0 ? (
                    <span className="font-semibold text-emerald-700">
                      Save {formatLkr(saving)} ({course.discountPercent}% off)
                    </span>
                  ) : (
                    'One payment for every unit'
                  )}
                  {' · or buy units one at a time'}
                </p>
                {ownsSome && (
                  <p className="mt-2 text-sm font-medium text-slate-700">
                    You have {v.ownedUnitCount} of {course.units.length} units
                  </p>
                )}
              </>
            )}

            <div className="mt-5 space-y-3">
              <Alert>{error}</Alert>

              {(enrolled || ownsSome) && v.firstLessonId && (
                <Link href={`/student/learn/${v.firstLessonId}`} className={buttonClass('primary', 'lg', 'w-full')}>
                  <PlayCircle className="h-4 w-4" aria-hidden />
                  Start learning
                </Link>
              )}

              {v.status === 'pending' && (
                <Alert kind="info">
                  Your slip for all units is being checked. You’ll get access as soon as an admin approves it.{' '}
                  <Link href="/student/payments" className="font-semibold underline underline-offset-2">
                    View payments
                  </Link>
                </Alert>
              )}

              {v.status === 'rejected' && (
                <Alert kind="warning">
                  Your last slip for all units was rejected{v.rejectReason ? `: ${v.rejectReason}` : '.'} You can upload a new one.
                </Alert>
              )}

              {(v.status === 'none' || v.status === 'rejected') &&
                (free ? (
                  <Button className="w-full" size="lg" loading={enrolling} onClick={enrollFree}>
                    Enroll for free
                  </Button>
                ) : (
                  <Link href={`/student/checkout/${course.id}`} className={buttonClass('primary', 'lg', 'w-full')}>
                    {v.status === 'rejected' ? 'Upload a new slip' : ownsSome ? 'Buy the other units' : 'Buy all units — bank slip'}
                  </Link>
                ))}

              {!enrolled && !ownsSome && v.firstLessonId && (
                <Link href={`/student/learn/${v.firstLessonId}`} className={buttonClass('secondary', 'lg', 'w-full')}>
                  <Eye className="h-4 w-4" aria-hidden />
                  Watch free preview
                </Link>
              )}
            </div>

            <ul className="mt-6 space-y-2.5 border-t border-slate-200/70 pt-5 text-sm text-slate-600">
              <li className="flex items-center gap-2.5">
                <PlayCircle className="h-4 w-4 text-slate-400" aria-hidden />
                {lessonCount} video lesson{lessonCount === 1 ? '' : 's'}
              </li>
              <li className="flex items-center gap-2.5">
                <GraduationCap className="h-4 w-4 text-slate-400" aria-hidden />
                Taught by {course.teacher.name}
              </li>
              <li className="flex items-center gap-2.5">
                <ShieldCheck className="h-4 w-4 text-slate-400" aria-hidden />
                Watch on the web and Android app
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}

type Unit = CatalogCourseDetail['units'][number];

/**
 * Printed handout for a unit: "I need the handout" once the student owns it. Without a postal
 * address they're sent to their profile to add one, then brought back here.
 */
function HandoutStrip({
  courseId,
  unit,
  owned,
  onChange,
}: {
  courseId: string;
  unit: Unit;
  owned: boolean;
  onChange: (h: Unit['viewer']['handout']) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [needsAddress, setNeedsAddress] = useState(false);
  const [error, setError] = useState('');
  const h = unit.viewer.handout;
  const day = (iso: string) => new Date(iso).toLocaleDateString('en-LK', { day: 'numeric', month: 'short' });

  async function ask() {
    setBusy(true);
    setError('');
    try {
      onChange(await enrollApi.requestHandout(unit.id));
    } catch (err) {
      const e = apiErrors(err);
      if (e.code === 'ADDRESS_REQUIRED') setNeedsAddress(true);
      else setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    setBusy(true);
    setError('');
    try {
      await enrollApi.cancelHandout(unit.id);
      onChange(null);
    } catch (err) {
      setError(apiErrors(err).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="border-b border-slate-200/70 bg-[var(--sky)]/60 px-5 py-3 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <Printer className="h-4 w-4 shrink-0 text-brand-600" aria-hidden />
        <p className="min-w-0 flex-1 text-slate-700">
          {!owned
            ? 'Comes with a printed handout, posted to you.'
            : h?.status === 'POSTED'
              ? `Your printed handout was posted on ${day(h.postedAt!)}.`
              : h
                ? `Handout requested on ${day(h.requestedAt)}. We’ll post it to the address in your profile.`
                : 'This unit has a printed handout. Want it posted to you?'}
        </p>
        {owned && !h && (
          <Button size="sm" variant="accent" icon={Printer} loading={busy} onClick={ask}>
            I need the handout
          </Button>
        )}
        {owned && h?.status === 'REQUESTED' && (
          <Button size="sm" variant="ghost" loading={busy} onClick={cancel}>
            Cancel request
          </Button>
        )}
      </div>
      {needsAddress && (
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-amber-50 px-4 py-3 text-amber-900 ring-1 ring-inset ring-amber-200">
          <MapPin className="h-4 w-4 shrink-0" aria-hidden />
          <p className="min-w-0 flex-1">Add your postal address in your profile so we can post the handout.</p>
          <Link
            href={`/student/profile?back=${encodeURIComponent(`/student/courses/${courseId}`)}#address`}
            className={buttonClass('primary', 'sm', 'shrink-0')}
          >
            Add address
          </Link>
        </div>
      )}
      {error && <p className="mt-2 text-red-600">{error}</p>}
    </div>
  );
}

/** Price and Buy button (or Owned / under review) on a unit. */
function UnitAction({ courseId, unit }: { courseId: string; unit: CatalogCourseDetail['units'][number] }) {
  if (unit.viewer.status === 'owned') {
    return <Badge tone="green">{unit.priceCents === 0 ? 'Free' : 'Owned'}</Badge>;
  }
  if (unit.viewer.status === 'pending') {
    return <Badge tone="amber">Slip in review</Badge>;
  }
  return (
    <Link
      href={`/student/checkout/${courseId}?unit=${unit.id}`}
      className={buttonClass('secondary', 'sm', 'shrink-0')}
      aria-label={`Buy ${unit.title} for ${formatLkr(unit.priceCents)}`}
    >
      Buy · {formatLkr(unit.priceCents)}
    </Link>
  );
}

function Meta({ icon: Icon, label }: { icon: typeof Layers; label: string }) {
  return (
    <div className="flex items-center gap-2 text-slate-600">
      <Icon className="h-4 w-4 text-slate-400" aria-hidden />
      <span>{label}</span>
    </div>
  );
}

/** "5 lessons · 42 mins", plus "2/5 watched" once the student has the unit. */
function UnitSummary({ lessons, owned }: { lessons: CatalogCourseDetail['units'][number]['lessons']; owned: boolean }) {
  const length = formatDuration(lessons.reduce((n, l) => n + (l.durationSeconds ?? 0), 0));
  const videos = lessons.filter((l) => l.hasVideo);
  const done = countDone(videos);
  return (
    <span className="hidden shrink-0 text-xs text-slate-500 sm:inline">
      {lessons.length} lesson{lessons.length === 1 ? '' : 's'}
      {length && ` · ${length}`}
      {owned && videos.length > 0 && done > 0 && (
        <span className={cn('ml-1 font-semibold', done === videos.length ? 'text-emerald-600' : 'text-slate-700')}>
          · {done}/{videos.length} watched
        </span>
      )}
    </span>
  );
}

function LessonIcon({ state }: { state: 'open' | 'done' | 'preview' | 'locked' | 'soon' }) {
  const Icon = state === 'locked' ? Lock : state === 'soon' ? Clock3 : state === 'done' ? CheckCircle2 : PlayCircle;
  return (
    <span
      className={cn(
        'flex h-7 w-7 shrink-0 items-center justify-center rounded-full',
        state === 'open' && 'bg-brand-50 text-brand-600',
        state === 'done' && 'bg-emerald-50 text-emerald-600',
        state === 'preview' && 'bg-brand-50 text-brand-600',
        state === 'locked' && 'bg-slate-100 text-slate-400',
        state === 'soon' && 'bg-slate-100 text-slate-400',
      )}
      aria-label={state === 'locked' ? 'Locked' : state === 'soon' ? 'Coming soon' : state === 'done' ? 'Watched' : 'Available'}
    >
      <Icon className={state === 'done' ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
    </span>
  );
}

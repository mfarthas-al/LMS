'use client';

import type { LearnLesson, LessonProgressInfo } from '@lms/shared';
import { ArrowLeft, CheckCircle2, ChevronLeft, ChevronRight, Clock, FileText, Lock, PlayCircle, ShieldAlert, VideoOff } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Alert, Badge, buttonClass, Skeleton } from '@/components/ui';
import { SecureYouTubePlayer } from '@/components/video-player/SecureYouTubePlayer';
import { countDone, formatClock, LessonProgressMark, ProgressBar } from '@/features/progress/progress';
import { formatDuration } from '@/features/extras/widgets';
import { learnApi } from '@/lib/api';
import { apiErrors } from '@/lib/forms';
import { cn } from '@/lib/utils';

export default function Page() {
  const { lessonId } = useParams<{ lessonId: string }>();
  const [data, setData] = useState<LearnLesson | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setData(null);
    setError('');
    learnApi.lesson(lessonId).then(setData, (err) => setError(apiErrors(err).message));
  }, [lessonId]);

  /** The player reports progress as the student watches: update the page without reloading. */
  function onProgress(progress: LessonProgressInfo) {
    setData((d) =>
      d && {
        ...d,
        lesson: { ...d.lesson, progress },
        units: d.units.map((u) => ({
          ...u,
          lessons: u.lessons.map((l) => (l.id === d.lesson.id ? { ...l, progress } : l)),
        })),
      },
    );
  }

  if (error) {
    return (
      <div className="space-y-4">
        <Link href="/student/my-courses" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900">
          <ArrowLeft className="h-4 w-4" aria-hidden />
          My subjects
        </Link>
        <Alert>{error}</Alert>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_21rem]" role="status" aria-label="Loading">
        <div className="space-y-4">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-7 w-2/3" />
          <Skeleton className="aspect-video w-full rounded-2xl" />
        </div>
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    );
  }

  const { lesson, course, units, access } = data;

  // Flat, ordered outline for previous / next (only lessons the viewer can open).
  const flat = units.flatMap((u) => u.lessons);
  const index = flat.findIndex((l) => l.id === lesson.id);
  const prev = flat.slice(0, Math.max(index, 0)).reverse().find((l) => !l.locked);
  const next = flat.slice(index + 1).find((l) => !l.locked);
  const unitIndex = units.findIndex((u) => u.lessons.some((l) => l.id === lesson.id));
  // Progress only for students who can watch: count the video lessons open to them.
  const watchable = flat.filter((l) => !l.locked && l.hasVideo);
  const done = countDone(watchable);
  const showProgress = access !== 'staff' && watchable.length > 0;
  const length = formatDuration(lesson.durationSeconds);

  return (
    <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="min-w-0 space-y-6">
        {/* Header */}
        <div>
          <Link
            href={`/student/courses/${course.id}`}
            className="inline-flex max-w-full items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden />
            <span className="truncate">{course.title}</span>
          </Link>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {unitIndex >= 0 && (
              <span className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
                Unit {units[unitIndex]!.number} · Lesson {units[unitIndex]!.lessons.findIndex((l) => l.id === lesson.id) + 1}
              </span>
            )}
            {access === 'free_preview' && <Badge tone="brand">Free preview</Badge>}
            {lesson.progress?.completed && (
              <Badge tone="green">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                Watched
              </Badge>
            )}
          </div>
          <h1 className="mt-1.5 text-xl font-semibold leading-snug sm:text-2xl">{lesson.title}</h1>
          {length && (
            <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-slate-500">
              <Clock className="h-3.5 w-3.5" aria-hidden />
              {length}
              {lesson.progress && !lesson.progress.completed && lesson.progress.percent > 0 && (
                <span className="text-slate-400">· {lesson.progress.percent}% watched</span>
              )}
            </p>
          )}
        </div>

        {/* Player */}
        <div className="overflow-hidden rounded-2xl bg-slate-900 shadow-raised ring-1 ring-slate-900/5">
          {access === 'locked' ? (
            <div className="flex aspect-video flex-col items-center justify-center gap-3 p-6 text-center text-white">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/10">
                <Lock className="h-5 w-5" aria-hidden />
              </span>
              <p className="text-lg font-bold tracking-tight text-white">This lesson is part of the paid subject</p>
              <p className="max-w-sm text-sm text-white/65">Enroll in the subject to unlock every lesson.</p>
              <Link href={`/student/courses/${course.id}`} className={buttonClass('secondary', 'md', 'mt-2 border-transparent')}>
                Enroll in this subject
              </Link>
            </div>
          ) : lesson.hasVideo ? (
            // key: a fresh player (and playback grant) per lesson
            <SecureYouTubePlayer key={lesson.id} lessonId={lesson.id} title={lesson.title} onProgress={onProgress} />
          ) : (
            <div className="flex aspect-video flex-col items-center justify-center gap-3 text-sm text-white/65">
              <VideoOff className="h-6 w-6" aria-hidden />
              The video for this lesson hasn’t been added yet.
            </div>
          )}
        </div>

        {/* Previous / next */}
        <div className="flex items-center justify-between gap-3">
          {prev ? (
            <Link href={`/student/learn/${prev.id}`} className={buttonClass('secondary', 'md', 'min-w-0 max-w-[48%]')}>
              <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden />
              <span className="truncate">
                <span className="sm:hidden">Previous</span>
                <span className="hidden sm:inline">{prev.title}</span>
              </span>
            </Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link href={`/student/learn/${next.id}`} className={buttonClass('primary', 'md', 'min-w-0 max-w-[48%]')}>
              <span className="truncate">
                <span className="sm:hidden">Next lesson</span>
                <span className="hidden sm:inline">Next: {next.title}</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0" aria-hidden />
            </Link>
          ) : (
            <span />
          )}
        </div>

        {/* Notes */}
        {lesson.description && (
          <section className="surface p-6">
            <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-brand-600">
              <FileText className="h-4 w-4 text-slate-400" aria-hidden />
              Lesson notes
            </h2>
            <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-slate-700">{lesson.description}</p>
          </section>
        )}

        <p className="flex items-start gap-2 text-xs leading-relaxed text-slate-500">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          Videos are for your own use. Each video shows your name and account, and sharing or recording it can lead to
          your account being disabled.
        </p>
      </div>

      {/* Course outline */}
      <aside className="overflow-hidden surface xl:sticky xl:top-8">
        <div className="border-b border-slate-200/70 px-5 py-4">
          <p className="text-lg font-bold tracking-tight text-brand-600">Units</p>
          <p className="mt-0.5 text-xs text-slate-500">
            {flat.length} lessons · by {course.teacherName}
          </p>
          {showProgress && (
            <div className="mt-3">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-600">
                  {done} of {watchable.length} watched
                </span>
                <span className="font-semibold tabular-nums text-slate-500">
                  {Math.round((done / watchable.length) * 100)}%
                </span>
              </div>
              <ProgressBar percent={(done / watchable.length) * 100} label="Subject progress" />
            </div>
          )}
        </div>
        <ol className="scrollbar-thin max-h-[70vh] overflow-y-auto p-2">
          {units.map((u) => (
            <li key={u.id} className="pb-2">
              <p className="px-3 pb-1.5 pt-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                Unit {u.number} · {u.title}
              </p>
              <ul className="space-y-0.5">
                {u.lessons.map((l, li) => {
                  const current = l.id === lesson.id;
                  const content = (
                    <>
                      <span
                        className={cn(
                          'flex h-6 w-6 shrink-0 items-center justify-center rounded-full',
                          current ? 'bg-brand-600 text-white' : l.locked ? 'bg-slate-100 text-slate-400' : 'bg-slate-100 text-slate-500',
                        )}
                        aria-hidden
                      >
                        {l.locked ? (
                          <Lock className="h-3 w-3" />
                        ) : l.progress?.completed && !current ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        ) : (
                          <PlayCircle className="h-3.5 w-3.5" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">
                          <span className="mr-1.5 tabular-nums opacity-60">{u.number}.{li + 1}</span>
                          {l.title}
                        </span>
                        {l.progress && !l.progress.completed && l.progress.percent > 0 && (
                          <ProgressBar percent={l.progress.percent} label={`${l.title} progress`} className="mt-1 h-1" />
                        )}
                      </span>
                      {l.isFreePreview && !l.locked && access !== 'enrolled' && <Badge tone="brand">Free</Badge>}
                      {l.progress?.completed && current && <LessonProgressMark progress={l.progress} />}
                      {formatClock(l.durationSeconds) && (
                        <span className="shrink-0 text-xs tabular-nums text-slate-400">{formatClock(l.durationSeconds)}</span>
                      )}
                    </>
                  );
                  return (
                    <li key={l.id}>
                      {l.locked ? (
                        <span className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-400">{content}</span>
                      ) : (
                        <Link
                          href={`/student/learn/${l.id}`}
                          aria-current={current ? 'page' : undefined}
                          className={cn(
                            'flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors',
                            current ? 'bg-brand-50 font-semibold text-brand-700' : 'text-slate-700 hover:bg-slate-50',
                          )}
                        >
                          {content}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ol>
      </aside>
    </div>
  );
}

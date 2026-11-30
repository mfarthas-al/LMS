'use client';

import type { LearnLesson } from '@lms/shared';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Alert, Badge, Spinner } from '@/components/ui';
import { SecureYouTubePlayer } from '@/components/video-player/SecureYouTubePlayer';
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

  if (error) {
    return (
      <div className="space-y-4">
        <Alert>{error}</Alert>
        <Link href="/student" className="text-sm font-medium text-indigo-600">
          ← Back
        </Link>
      </div>
    );
  }
  if (!data) return <Spinner />;

  const { lesson, course, units, access } = data;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <div className="min-w-0 space-y-4">
        <div>
          <p className="text-sm text-slate-500">{course.title}</p>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{lesson.title}</h1>
        </div>

        {access === 'locked' ? (
          <div className="flex aspect-video flex-col items-center justify-center gap-2 rounded-xl bg-slate-900 p-6 text-center text-white">
            <span className="text-3xl" aria-hidden>
              🔒
            </span>
            <p className="font-medium">This lesson is part of the paid course.</p>
            <p className="text-sm text-white/70">Enroll in the course to unlock every lesson.</p>
            <Link
              href={`/student/courses/${course.id}`}
              className="mt-2 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100"
            >
              Enroll in this course
            </Link>
          </div>
        ) : lesson.hasVideo ? (
          // key: a fresh player (and playback grant) per lesson
          <SecureYouTubePlayer key={lesson.id} lessonId={lesson.id} title={lesson.title} />
        ) : (
          <div className="flex aspect-video items-center justify-center rounded-xl bg-slate-900 text-sm text-white/70">
            The video for this lesson hasn’t been added yet.
          </div>
        )}

        {access === 'free_preview' && <Alert kind="info">Free preview lesson.</Alert>}

        {lesson.description && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-900">Lesson notes</h2>
            <p className="mt-2 whitespace-pre-line text-sm text-slate-700">{lesson.description}</p>
          </section>
        )}
        <p className="text-xs text-slate-500">
          Videos are for your own use. Each video shows your name and account, and sharing or recording it can
          lead to your account being disabled.
        </p>
      </div>

      <aside className="h-fit rounded-2xl border border-slate-200 bg-white lg:sticky lg:top-6">
        <div className="border-b border-slate-100 px-4 py-3">
          <p className="text-sm font-semibold">Course content</p>
          <p className="text-xs text-slate-500">by {course.teacherName}</p>
        </div>
        <ol className="max-h-[70vh] overflow-y-auto py-2">
          {units.map((u, ui) => (
            <li key={u.id} className="px-2 py-1">
              <p className="px-2 pb-1 pt-2 text-xs font-medium uppercase tracking-wide text-slate-400">
                Unit {ui + 1} · {u.title}
              </p>
              <ul>
                {u.lessons.map((l) => {
                  const current = l.id === lesson.id;
                  const content = (
                    <>
                      <span className="w-4 shrink-0 text-center text-xs" aria-hidden>
                        {l.locked ? '🔒' : current ? '›' : '•'}
                      </span>
                      <span className="min-w-0 flex-1 truncate">{l.title}</span>
                      {l.isFreePreview && l.locked === false && access !== 'enrolled' && <Badge tone="indigo">Free</Badge>}
                    </>
                  );
                  return (
                    <li key={l.id}>
                      {l.locked ? (
                        <span className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm text-slate-400">{content}</span>
                      ) : (
                        <Link
                          href={`/student/learn/${l.id}`}
                          aria-current={current ? 'page' : undefined}
                          className={cn(
                            'flex items-center gap-2 rounded-lg px-2 py-2 text-sm',
                            current ? 'bg-indigo-50 font-medium text-indigo-700' : 'text-slate-700 hover:bg-slate-50',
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

'use client';

import { formatLkr, MEDIUM_LABEL, unitSchema, type ManagedCourse, type ManagedLesson, type ManagedUnit } from '@lms/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Alert, Badge, Button, Field, Spinner } from '@/components/ui';
import { coursesApi } from '@/lib/api';
import { apiErrors, validate } from '@/lib/forms';
import { cn } from '@/lib/utils';
import { CourseDetailsForm } from './CourseDetailsForm';
import { LessonForm } from './LessonForm';
import { PlayableThumbnail, VideoEmbed } from './VideoPreview';

/** What's open for editing. Only one form at a time keeps the page calm. */
type Editing =
  | { kind: 'details' }
  | { kind: 'new-unit' }
  | { kind: 'unit'; unitId: string }
  | { kind: 'new-lesson'; unitId: string }
  | { kind: 'lesson'; lessonId: string }
  | null;

/**
 * Course page for its teacher (full editing) and for admins (read-only, can unpublish).
 * Every API mutation returns the whole updated course, which replaces local state.
 */
export function CourseEditor({ courseId, backHref }: { courseId: string; backHref: string }) {
  const router = useRouter();
  const [course, setCourse] = useState<ManagedCourse | null>(null);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<Editing>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    coursesApi.get(courseId).then(setCourse, (err) => setLoadError(apiErrors(err).message));
  }, [courseId]);

  /** Runs a mutation that returns the updated course. */
  const run = useCallback(async (key: string, fn: () => Promise<ManagedCourse>) => {
    setBusy(key);
    setError('');
    try {
      setCourse(await fn());
      return true;
    } catch (err) {
      setError(apiErrors(err).message);
      return false;
    } finally {
      setBusy(null);
    }
  }, []);

  if (loadError) {
    return (
      <div className="space-y-4">
        <Alert>{loadError}</Alert>
        <Link href={backHref} className="text-sm font-medium text-indigo-600">
          ← Back to courses
        </Link>
      </div>
    );
  }
  if (!course) return <Spinner />;

  const lessonCount = course.units.reduce((n, u) => n + u.lessons.length, 0);
  const videoCount = course.units.reduce((n, u) => n + u.lessons.filter((l) => l.youtubeVideoId).length, 0);
  const edit = course.canEdit;

  async function togglePublish() {
    if (!course) return;
    if (course.isPublished && !confirm('Unpublish this course? It will be hidden from the course catalogue.')) return;
    await run('publish', () => coursesApi.setPublished(course.id, !course.isPublished));
  }

  async function deleteCourse() {
    if (!course || !confirm(`Delete “${course.title}” and all its units and lessons? This can't be undone.`)) return;
    setBusy('delete');
    setError('');
    try {
      await coursesApi.remove(course.id);
      router.replace(backHref);
    } catch (err) {
      setError(apiErrors(err).message);
      setBusy(null);
    }
  }

  function move<T extends { id: string }>(list: T[], index: number, delta: -1 | 1): string[] {
    const ids = list.map((x) => x.id);
    const [id] = ids.splice(index, 1);
    ids.splice(index + delta, 0, id!);
    return ids;
  }

  return (
    <div className="space-y-6">
      <Link href={backHref} className="text-sm font-medium text-indigo-600 hover:text-indigo-700">
        ← All courses
      </Link>

      {/* Header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight">{course.title}</h1>
              {course.isPublished ? <Badge tone="green">Published</Badge> : <Badge tone="amber">Draft</Badge>}
            </div>
            <p className="mt-1 text-sm text-slate-600">
              {[course.grade, course.subject, course.medium && MEDIUM_LABEL[course.medium]].filter(Boolean).join(' · ') ||
                'No grade or subject yet'}
              {' · '}
              <span className="font-medium text-slate-900">{formatLkr(course.priceCents)}</span>
            </p>
            {!edit && <p className="mt-1 text-sm text-slate-500">Teacher: {course.teacher.name}</p>}
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            {edit && editing?.kind !== 'details' && (
              <Button variant="secondary" onClick={() => setEditing({ kind: 'details' })}>
                Edit details
              </Button>
            )}
            {(edit || course.isPublished) && (
              <Button
                variant={course.isPublished ? 'secondary' : 'primary'}
                loading={busy === 'publish'}
                onClick={togglePublish}
              >
                {course.isPublished ? 'Unpublish' : 'Publish'}
              </Button>
            )}
          </div>
        </div>

        {course.description && editing?.kind !== 'details' && (
          <p className="mt-4 whitespace-pre-line text-sm text-slate-700">{course.description}</p>
        )}

        {edit && !course.isPublished && videoCount === 0 && (
          <div className="mt-4">
            <Alert kind="info">Add at least one lesson with a video, then publish so students can find this course.</Alert>
          </div>
        )}

        {editing?.kind === 'details' && (
          <div className="mt-6 border-t border-slate-100 pt-6">
            <CourseDetailsForm
              initial={course}
              submitLabel="Save details"
              onCancel={() => setEditing(null)}
              onSubmit={async (input) => {
                setCourse(await coursesApi.update(course.id, input));
                setEditing(null);
              }}
            />
          </div>
        )}
      </section>

      <Alert>{error}</Alert>

      {/* Curriculum */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold">Content</h2>
            <p className="text-sm text-slate-500">
              {course.units.length} unit{course.units.length === 1 ? '' : 's'} · {lessonCount} lesson
              {lessonCount === 1 ? '' : 's'} · {videoCount} with video
            </p>
          </div>
          {edit && editing?.kind !== 'new-unit' && (
            <Button onClick={() => setEditing({ kind: 'new-unit' })}>Add unit</Button>
          )}
        </div>

        {editing?.kind === 'new-unit' && (
          <UnitTitleForm
            submitLabel="Add unit"
            onCancel={() => setEditing(null)}
            onSubmit={async (title) => {
              if (await run('new-unit', () => coursesApi.addUnit(course.id, title))) setEditing(null);
            }}
          />
        )}

        {course.units.length === 0 && editing?.kind !== 'new-unit' && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            {edit
              ? 'Split the course into units (e.g. months or chapters), then add lessons to each unit.'
              : 'This course has no content yet.'}
          </div>
        )}

        {course.units.map((unit, ui) => (
          <UnitCard
            key={unit.id}
            unit={unit}
            index={ui}
            edit={edit}
            editing={editing}
            setEditing={setEditing}
            busy={busy}
            first={ui === 0}
            last={ui === course.units.length - 1}
            onMove={(delta) => run(`unit-move-${unit.id}`, () => coursesApi.reorderUnits(course.id, move(course.units, ui, delta)))}
            onRename={(title) => run(`unit-${unit.id}`, () => coursesApi.renameUnit(unit.id, title))}
            onDelete={() => {
              if (!confirm(`Delete “${unit.title}” and its ${unit.lessons.length} lesson(s)?`)) return;
              void run(`unit-del-${unit.id}`, () => coursesApi.removeUnit(unit.id));
            }}
            onAddLesson={async (input) => {
              setCourse(await coursesApi.addLesson(unit.id, input));
              setEditing(null);
            }}
            onUpdateLesson={async (lessonId, input) => {
              setCourse(await coursesApi.updateLesson(lessonId, input));
              setEditing(null);
            }}
            onMoveLesson={(li, delta) =>
              run(`lesson-move-${unit.lessons[li]!.id}`, () => coursesApi.reorderLessons(unit.id, move(unit.lessons, li, delta)))
            }
            onDeleteLesson={(lesson) => {
              if (!confirm(`Delete lesson “${lesson.title}”?`)) return;
              void run(`lesson-del-${lesson.id}`, () => coursesApi.removeLesson(lesson.id));
            }}
          />
        ))}
      </section>

      {edit && (
        <section className="rounded-2xl border border-red-200 bg-white p-6">
          <h2 className="text-base font-semibold text-red-700">Delete course</h2>
          <p className="mt-1 text-sm text-slate-600">
            {course.hasStudents
              ? 'Students have paid for this course, so it can’t be deleted. Unpublish it to hide it instead.'
              : 'Removes the course with all its units and lessons. Videos stay on YouTube.'}
          </p>
          <Button
            variant="danger"
            className="mt-4"
            disabled={course.hasStudents}
            loading={busy === 'delete'}
            onClick={deleteCourse}
          >
            Delete course
          </Button>
        </section>
      )}
    </div>
  );
}

function UnitCard({
  unit,
  index,
  edit,
  editing,
  setEditing,
  busy,
  first,
  last,
  onMove,
  onRename,
  onDelete,
  onAddLesson,
  onUpdateLesson,
  onMoveLesson,
  onDeleteLesson,
}: {
  unit: ManagedUnit;
  index: number;
  edit: boolean;
  editing: Editing;
  setEditing: (e: Editing) => void;
  busy: string | null;
  first: boolean;
  last: boolean;
  onMove: (delta: -1 | 1) => Promise<boolean>;
  onRename: (title: string) => Promise<boolean>;
  onDelete: () => void;
  onAddLesson: Parameters<typeof LessonForm>[0]['onSubmit'];
  onUpdateLesson: (lessonId: string, input: Parameters<Parameters<typeof LessonForm>[0]['onSubmit']>[0]) => Promise<void>;
  onMoveLesson: (index: number, delta: -1 | 1) => Promise<boolean>;
  onDeleteLesson: (lesson: ManagedLesson) => void;
}) {
  const [playing, setPlaying] = useState<string | null>(null);
  const renaming = editing?.kind === 'unit' && editing.unitId === unit.id;
  const adding = editing?.kind === 'new-lesson' && editing.unitId === unit.id;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-4 py-3">
        {renaming ? (
          <div className="flex-1">
            <UnitTitleForm
              initial={unit.title}
              submitLabel="Save"
              onCancel={() => setEditing(null)}
              onSubmit={async (title) => {
                if (await onRename(title)) setEditing(null);
              }}
            />
          </div>
        ) : (
          <>
            <div className="min-w-[12rem] flex-1">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Unit {index + 1}</p>
              <h3 className="break-words font-semibold">{unit.title}</h3>
            </div>
            {edit && (
              <div className="flex items-center gap-1">
                <IconButton label="Move unit up" disabled={first || !!busy} onClick={() => onMove(-1)}>↑</IconButton>
                <IconButton label="Move unit down" disabled={last || !!busy} onClick={() => onMove(1)}>↓</IconButton>
                <Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => setEditing({ kind: 'unit', unitId: unit.id })}>
                  Rename
                </Button>
                <Button
                  variant="ghost"
                  className="px-2 py-1 text-xs text-red-600 hover:bg-red-50"
                  loading={busy === `unit-del-${unit.id}`}
                  onClick={onDelete}
                >
                  Delete
                </Button>
              </div>
            )}
          </>
        )}
      </div>

      <ul className="divide-y divide-slate-100">
        {unit.lessons.map((lesson, li) =>
          editing?.kind === 'lesson' && editing.lessonId === lesson.id ? (
            <li key={lesson.id} className="p-4">
              <LessonForm
                initial={lesson}
                submitLabel="Save lesson"
                onCancel={() => setEditing(null)}
                onSubmit={(input) => onUpdateLesson(lesson.id, input)}
              />
            </li>
          ) : (
            <li key={lesson.id} className="px-4 py-3">
             <div className="flex flex-wrap items-center gap-3">
              <span className="w-6 text-center text-sm text-slate-400">{li + 1}</span>
              {lesson.youtubeVideoId ? (
                <PlayableThumbnail
                  videoId={lesson.youtubeVideoId}
                  label={playing === lesson.id ? `Close video: ${lesson.title}` : `Play video: ${lesson.title}`}
                  onClick={() => setPlaying(playing === lesson.id ? null : lesson.id)}
                />
              ) : (
                <div className="flex h-12 w-20 shrink-0 items-center justify-center rounded bg-slate-100 text-[10px] text-slate-400">
                  No video
                </div>
              )}
              <div className="min-w-0 flex-1">
                {lesson.youtubeVideoId ? (
                  <button
                    type="button"
                    onClick={() => setPlaying(playing === lesson.id ? null : lesson.id)}
                    className="block max-w-full truncate text-left text-sm font-medium text-slate-900 hover:text-indigo-700"
                  >
                    {lesson.title}
                  </button>
                ) : (
                  <p className="truncate text-sm font-medium text-slate-900">{lesson.title}</p>
                )}
                <div className="mt-0.5 flex flex-wrap gap-1.5">
                  {lesson.isFreePreview && <Badge tone="indigo">Free preview</Badge>}
                  {!lesson.youtubeVideoId && <Badge tone="amber">Video missing</Badge>}
                </div>
              </div>
              {edit && (
                <div className="flex items-center gap-1">
                  <IconButton label="Move lesson up" disabled={li === 0 || !!busy} onClick={() => onMoveLesson(li, -1)}>↑</IconButton>
                  <IconButton
                    label="Move lesson down"
                    disabled={li === unit.lessons.length - 1 || !!busy}
                    onClick={() => onMoveLesson(li, 1)}
                  >
                    ↓
                  </IconButton>
                  <Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => setEditing({ kind: 'lesson', lessonId: lesson.id })}>
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    className="px-2 py-1 text-xs text-red-600 hover:bg-red-50"
                    loading={busy === `lesson-del-${lesson.id}`}
                    onClick={() => onDeleteLesson(lesson)}
                  >
                    Delete
                  </Button>
                </div>
              )}
             </div>
              {playing === lesson.id && lesson.youtubeVideoId && (
                <div className="mt-3 max-w-2xl sm:ml-9">
                  <VideoEmbed videoId={lesson.youtubeVideoId} title={lesson.title} />
                </div>
              )}
            </li>
          ),
        )}
        {unit.lessons.length === 0 && !adding && (
          <li className="px-4 py-6 text-center text-sm text-slate-500">No lessons in this unit yet.</li>
        )}
      </ul>

      {edit && (
        <div className="border-t border-slate-100 p-4">
          {adding ? (
            <LessonForm submitLabel="Add lesson" onCancel={() => setEditing(null)} onSubmit={onAddLesson} />
          ) : (
            <Button variant="secondary" onClick={() => setEditing({ kind: 'new-lesson', unitId: unit.id })}>
              + Add lesson
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

function UnitTitleForm({
  initial = '',
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: string;
  submitLabel: string;
  onSubmit: (title: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(initial);
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const { data, errors } = validate(unitSchema, { title });
    setError(errors.title);
    if (!data) return;
    setLoading(true);
    await onSubmit(data.title);
    setLoading(false);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded-xl bg-white sm:flex-row sm:items-start" noValidate>
      <Field
        label="Unit title"
        placeholder="e.g. January — Algebra"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        error={error}
        className="flex-1"
        autoFocus
      />
      <div className="flex gap-2 sm:mt-[1.6rem]">
        <Button type="submit" loading={loading}>
          {submitLabel}
        </Button>
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'h-7 w-7 rounded-md text-sm text-slate-500 transition hover:bg-slate-100 hover:text-slate-900',
        'disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent',
      )}
    >
      {children}
    </button>
  );
}

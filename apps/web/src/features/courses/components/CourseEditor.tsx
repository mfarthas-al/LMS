'use client';

import {
  formatLkr,
  MEDIUM_LABEL,
  unitNumber,
  unitSchema,
  type UnitInput,
  type ActivityEntry,
  type ManagedCourse,
  type ManagedLesson,
  type ManagedUnit,
} from '@lms/shared';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  EyeOff,
  History,
  Layers,
  ShieldCheck,
  Pencil,
  PlayCircle,
  Plus,
  Send,
  Trash2,
  TriangleAlert,
  Video,
  VideoOff,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Dropdown } from '@/components/Dropdown';
import { useAuth } from '@/components/auth/AuthProvider';
import { Alert, Avatar, Badge, Button, EmptyState, Field, Skeleton } from '@/components/ui';
import { ActivityFeed } from '@/features/admin/components/ActivityFeed';
import { coursesApi } from '@/lib/api';
import { apiErrors, validate, type FieldErrors } from '@/lib/forms';
import { cn } from '@/lib/utils';
import { formatDuration } from '@/features/extras/widgets';
import { formatClock } from '@/features/progress/progress';
import { CourseCover } from './CourseCover';
import { useTeacherOptions } from '../hooks/useTeacherOptions';
import { CourseDetailsForm, toCents } from './CourseDetailsForm';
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

function BackLink({ href }: { href: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-slate-900"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden />
      All subjects
    </Link>
  );
}

/**
 * Course page for its teacher and for admins: both can edit everything; admins can also change
 * the course's teacher. Every change is recorded and shown in the History panel.
 * Every API mutation returns the whole updated course, which replaces local state.
 */
export function CourseEditor({ courseId, backHref }: { courseId: string; backHref: string }) {
  const router = useRouter();
  const { user } = useAuth();
  const [course, setCourse] = useState<ManagedCourse | null>(null);
  const [history, setHistory] = useState<ActivityEntry[] | null>(null);
  const teachers = useTeacherOptions(!!course?.canChangeTeacher);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<Editing>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    coursesApi.get(courseId).then(setCourse, (err) => setLoadError(apiErrors(err).message));
  }, [courseId]);

  // Refresh the history whenever the course changes (every edit bumps updatedAt).
  const version = course ? `${course.updatedAt}|${course.isPublished}|${course.teacher.id}` : '';
  useEffect(() => {
    if (!version) return;
    coursesApi.activity(courseId).then(setHistory, () => setHistory([]));
  }, [courseId, version]);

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
        <BackLink href={backHref} />
        <Alert>{loadError}</Alert>
      </div>
    );
  }
  if (!course) {
    return (
      <div className="space-y-6" role="status" aria-label="Loading">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-44 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  const lessonCount = course.units.reduce((n, u) => n + u.lessons.length, 0);
  const videoCount = course.units.reduce((n, u) => n + u.lessons.filter((l) => l.youtubeVideoId).length, 0);
  const edit = course.canEdit;
  const actingForTeacher = edit && !!user && course.teacher.id !== user.id;
  const meta = [course.grade, course.subject, course.medium && MEDIUM_LABEL[course.medium]].filter(Boolean).join(' · ');

  async function togglePublish() {
    if (!course) return;
    if (course.isPublished && !confirm('Unpublish this subject? It will be hidden from the subject catalogue.')) return;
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

  /** The list's IDs with the item at `from` moved to `to` (both 0-based). */
  function move<T extends { id: string }>(list: T[], from: number, to: number): string[] {
    const ids = list.map((x) => x.id);
    const [id] = ids.splice(from, 1);
    ids.splice(to, 0, id!);
    return ids;
  }

  return (
    <div className="space-y-8">
      <BackLink href={backHref} />

      {/* Header */}
      <section className="overflow-hidden surface">
        <div className="flex flex-col gap-6 p-6 sm:p-7 md:flex-row md:items-start">
          <CourseCover
            id={course.id}
            title={course.title}
            subject={course.subject}
            grade={course.grade}
            className="hidden aspect-[4/3] w-44 shrink-0 rounded-xl md:block"
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              {course.isPublished ? (
                <Badge tone="green" dot>
                  Published
                </Badge>
              ) : (
                <Badge tone="amber" dot>
                  Draft
                </Badge>
              )}
              <span className="text-xs font-medium uppercase tracking-[0.06em] text-slate-500">
                {meta || 'No grade or subject yet'}
              </span>
            </div>
            <h1 className="mt-2.5 text-2xl font-semibold leading-tight">{course.title}</h1>
            {course.description && editing?.kind !== 'details' && (
              <p className="mt-2 line-clamp-3 max-w-3xl whitespace-pre-line text-sm leading-relaxed text-slate-600">
                {course.description}
              </p>
            )}
            <dl className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm">
              <Stat icon={Layers} label={`${course.units.length} unit${course.units.length === 1 ? '' : 's'}`} />
              <Stat icon={PlayCircle} label={`${lessonCount} lesson${lessonCount === 1 ? '' : 's'}`} />
              <Stat icon={Video} label={`${videoCount} with video`} />
              <span className="font-semibold text-slate-900">
                {course.unitsTotalCents === 0
                  ? 'Free'
                  : course.discountPercent > 0
                    ? `All units ${formatLkr(course.priceCents)} (${course.discountPercent}% off ${formatLkr(course.unitsTotalCents)})`
                    : `All units ${formatLkr(course.priceCents)}`}
              </span>
            </dl>
            {(!edit || actingForTeacher) && (
              <div className="mt-4 flex items-center gap-2 text-sm text-slate-600">
                <Avatar name={course.teacher.name} size="sm" />
                Teacher: <span className="font-medium text-slate-900">{course.teacher.name}</span>
              </div>
            )}
            <div className={cn('flex flex-wrap gap-2', (edit || course.isPublished) && 'mt-6 border-t border-slate-200/70 pt-5')}>
            {edit && editing?.kind !== 'details' && (
              <Button variant="secondary" icon={Pencil} onClick={() => setEditing({ kind: 'details' })}>
                Edit details
              </Button>
            )}
            {(edit || course.isPublished) && (
              <Button
                variant={course.isPublished ? 'secondary' : 'primary'}
                icon={course.isPublished ? EyeOff : Send}
                loading={busy === 'publish'}
                onClick={togglePublish}
              >
                {course.isPublished ? 'Unpublish' : 'Publish'}
              </Button>
            )}
            </div>
          </div>
        </div>

        {actingForTeacher && (
          <div className="border-t border-slate-200/70 px-6 py-4 sm:px-7">
            <div className="flex items-start gap-2.5 rounded-xl bg-brand-50/70 px-4 py-3 text-sm text-brand-800 ring-1 ring-inset ring-brand-100">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <p>
                You’re managing <span className="font-semibold">{course.teacher.name}</span>’s subject as an admin. Every change
                you make is recorded under your name in the History below.
              </p>
            </div>
          </div>
        )}

        {edit && !course.isPublished && videoCount === 0 && (
          <div className="border-t border-slate-200/70 px-6 py-4 sm:px-7">
            <Alert kind="info">Add at least one lesson with a video, then publish so students can find this subject.</Alert>
          </div>
        )}

        {editing?.kind === 'details' && (
          <div className="border-t border-slate-200/70 bg-slate-50/50 p-6 sm:p-7">
            <h2 className="mb-4 text-lg font-bold tracking-tight text-brand-600">Subject details</h2>
            <CourseDetailsForm
              initial={course}
              teachers={course.canChangeTeacher ? teachers : undefined}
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
            <h2 className="text-base font-semibold">Units</h2>
            <p className="mt-0.5 text-sm text-slate-500">
              {course.units.length} unit{course.units.length === 1 ? '' : 's'} · {lessonCount} lesson
              {lessonCount === 1 ? '' : 's'} · {videoCount} with video
            </p>
          </div>
          {edit && editing?.kind !== 'new-unit' && (
            <Button icon={Plus} onClick={() => setEditing({ kind: 'new-unit' })}>
              Add unit
            </Button>
          )}
        </div>

        {editing?.kind === 'new-unit' && (
          <div className="surface p-5">
            <UnitForm
              submitLabel="Add unit"
              suggestedNumber={Math.max(0, ...course.units.map((u) => u.position)) + 1}
              takenNumbers={course.units.map((u) => u.position)}
              onCancel={() => setEditing(null)}
              onSubmit={async (input) => {
                if (await run('new-unit', () => coursesApi.addUnit(course.id, input))) setEditing(null);
              }}
            />
          </div>
        )}

        {course.units.length === 0 && editing?.kind !== 'new-unit' && (
          <EmptyState
            icon={Layers}
            title={edit ? 'Add your first unit' : 'No content yet'}
            description={
              edit
                ? 'Add the units you sell (e.g. “Data Representation”), each with its unit number and price, then add lessons to each unit. Units are listed by their number, so you can add them in any order.'
                : 'This subject has no content yet.'
            }
          />
        )}

        {course.units.map((unit) => (
          <UnitCard
            key={unit.id}
            unit={unit}
            takenNumbers={course.units.filter((u) => u.id !== unit.id).map((u) => u.position)}
            edit={edit}
            editing={editing}
            setEditing={setEditing}
            busy={busy}
            onSave={(input) => run(`unit-${unit.id}`, () => coursesApi.updateUnit(unit.id, input))}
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
            onMoveLesson={(li, to) =>
              run(`lesson-move-${unit.lessons[li]!.id}`, () => coursesApi.reorderLessons(unit.id, move(unit.lessons, li, to)))
            }
            onDeleteLesson={(lesson) => {
              if (!confirm(`Delete lesson “${lesson.title}”?`)) return;
              void run(`lesson-del-${lesson.id}`, () => coursesApi.removeLesson(lesson.id));
            }}
          />
        ))}
      </section>

      {/* History: who created, edited and published this course */}
      <section className="surface p-6">
        <div className="mb-2 flex items-center gap-2">
          <History className="h-4 w-4 text-slate-400" aria-hidden />
          <h2 className="text-lg font-bold tracking-tight text-brand-600">History</h2>
        </div>
        <p className="mb-3 text-sm text-slate-500">Who created, edited and published this subject, newest first.</p>
        {history ? (
          <ActivityFeed entries={history} showCourse={false} compact empty="No changes recorded yet." />
        ) : (
          <Skeleton className="h-24 rounded-xl" />
        )}
      </section>

      {edit && (
        <section className="rounded-2xl border border-red-200 bg-white p-6 shadow-card">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600">
                <TriangleAlert className="h-4 w-4" aria-hidden />
              </span>
              <div>
                <h2 className="text-[15px] font-semibold text-slate-900">Delete subject</h2>
                <p className="mt-0.5 text-sm text-slate-600">
                  {course.hasStudents
                    ? 'Students have paid for this subject, so it can’t be deleted. Unpublish it to hide it instead.'
                    : 'Removes the subject with all its units and lessons. Videos stay on YouTube.'}
                </p>
              </div>
            </div>
            <Button
              variant="danger"
              icon={Trash2}
              className="shrink-0"
              disabled={course.hasStudents}
              loading={busy === 'delete'}
              onClick={deleteCourse}
            >
              Delete subject
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}

function Stat({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-slate-600">
      <Icon className="h-4 w-4 text-slate-400" aria-hidden />
      {label}
    </span>
  );
}

function UnitCard({
  unit,
  takenNumbers,
  edit,
  editing,
  setEditing,
  busy,
  onSave,
  onDelete,
  onAddLesson,
  onUpdateLesson,
  onMoveLesson,
  onDeleteLesson,
}: {
  unit: ManagedUnit;
  /** The other units' numbers in this subject. */
  takenNumbers: number[];
  edit: boolean;
  editing: Editing;
  setEditing: (e: Editing) => void;
  busy: string | null;
  onSave: (input: UnitInput) => Promise<boolean>;
  onDelete: () => void;
  onAddLesson: Parameters<typeof LessonForm>[0]['onSubmit'];
  onUpdateLesson: (lessonId: string, input: Parameters<Parameters<typeof LessonForm>[0]['onSubmit']>[0]) => Promise<void>;
  onMoveLesson: (index: number, to: number) => Promise<boolean>;
  onDeleteLesson: (lesson: ManagedLesson) => void;
}) {
  const [playing, setPlaying] = useState<string | null>(null);
  const renaming = editing?.kind === 'unit' && editing.unitId === unit.id;
  const adding = editing?.kind === 'new-lesson' && editing.unitId === unit.id;
  const unitLength = formatDuration(unit.lessons.reduce((n, l) => n + (l.durationSeconds ?? 0), 0));

  // No overflow-hidden on the card: the "move to" menus open outside it.
  return (
    <div className="surface">
      <div className="flex flex-wrap items-center gap-3 rounded-t-3xl border-b border-slate-200/70 bg-slate-50/60 px-4 py-3 sm:px-5">
        {renaming ? (
          <div className="flex-1">
            <UnitForm
              initial={unit}
              takenNumbers={takenNumbers}
              submitLabel="Save"
              onCancel={() => setEditing(null)}
              onSubmit={async (input) => {
                if (await onSave(input)) setEditing(null);
              }}
            />
          </div>
        ) : (
          <>
            <span className="flex h-8 shrink-0 items-center justify-center rounded-lg bg-white px-2.5 text-xs font-semibold text-slate-600 ring-1 ring-inset ring-slate-200">
              Unit {unit.position}
            </span>
            <div className="min-w-[10rem] flex-1">
              <h3 className="break-words text-lg font-bold tracking-tight text-brand-600">{unit.title}</h3>
              <p className="text-xs text-slate-500">
                {unit.lessons.length} lesson{unit.lessons.length === 1 ? '' : 's'}
                {unitLength && ` · ${unitLength}`}{' '}
                ·{' '}
                <span className="font-semibold text-slate-700">{unit.priceCents === 0 ? 'Free' : formatLkr(unit.priceCents)}</span>
                {unit.hasHandout && ' · printed handout'}
              </p>
            </div>
            {edit && (
              <div className="flex items-center gap-0.5">
                <IconButton icon={Pencil} label="Edit unit number, name or price" onClick={() => setEditing({ kind: 'unit', unitId: unit.id })} />
                <IconButton
                  icon={Trash2}
                  label="Delete unit"
                  tone="danger"
                  disabled={busy === `unit-del-${unit.id}`}
                  onClick={onDelete}
                />
              </div>
            )}
          </>
        )}
      </div>

      <ul className="divide-y divide-slate-200/60">
        {unit.lessons.map((lesson, li) =>
          editing?.kind === 'lesson' && editing.lessonId === lesson.id ? (
            <li key={lesson.id} className="p-4 sm:p-5">
              <LessonForm
                initial={lesson}
                submitLabel="Save lesson"
                onCancel={() => setEditing(null)}
                onSubmit={(input) => onUpdateLesson(lesson.id, input)}
              />
            </li>
          ) : (
            <li key={lesson.id} className="px-4 py-3 transition-colors hover:bg-slate-50/50 sm:px-5">
              <div className="flex items-center gap-3">
                <span
                  className="min-w-[1.5rem] shrink-0 text-center text-xs font-semibold tabular-nums text-slate-500"
                  title={`Lesson ${li + 1}`}
                >
                  {unit.position}.{li + 1}
                </span>
                {lesson.youtubeVideoId ? (
                  <PlayableThumbnail
                    videoId={lesson.youtubeVideoId}
                    label={playing === lesson.id ? `Close video: ${lesson.title}` : `Play video: ${lesson.title}`}
                    onClick={() => setPlaying(playing === lesson.id ? null : lesson.id)}
                    className="hidden h-12 w-20 sm:block"
                  />
                ) : (
                  <div className="hidden h-12 w-20 shrink-0 sm:flex items-center justify-center rounded-md bg-slate-100 text-slate-400 ring-1 ring-inset ring-slate-200">
                    <VideoOff className="h-4 w-4" aria-label="No video" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  {lesson.youtubeVideoId ? (
                    <button
                      type="button"
                      onClick={() => setPlaying(playing === lesson.id ? null : lesson.id)}
                      className="line-clamp-2 max-w-full text-left text-sm font-medium text-slate-900 hover:text-brand-700 sm:line-clamp-1"
                    >
                      {lesson.title}
                    </button>
                  ) : (
                    <p className="line-clamp-2 text-sm font-medium text-slate-900 sm:line-clamp-1">{lesson.title}</p>
                  )}
                  {(lesson.isFreePreview || !lesson.youtubeVideoId || formatClock(lesson.durationSeconds)) && (
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {lesson.youtubeVideoId && formatClock(lesson.durationSeconds) && (
                        <span className="text-xs tabular-nums text-slate-500">{formatClock(lesson.durationSeconds)}</span>
                      )}
                      {lesson.isFreePreview && <Badge tone="brand">Free preview</Badge>}
                      {!lesson.youtubeVideoId && (
                        <Badge tone="amber" dot>
                          Video missing
                        </Badge>
                      )}
                    </div>
                  )}
                </div>
                {edit && (
                  <div className="flex shrink-0 items-center gap-0.5">
                    <PositionSelect
                      label="Move lesson to"
                      noun="Lesson"
                      index={li}
                      count={unit.lessons.length}
                      disabled={!!busy}
                      onChange={(to) => void onMoveLesson(li, to)}
                    />
                    <IconButton
                      icon={ArrowUp}
                      label="Move lesson up"
                      disabled={li === 0 || !!busy}
                      onClick={() => onMoveLesson(li, li - 1)}
                    />
                    <IconButton
                      icon={ArrowDown}
                      label="Move lesson down"
                      disabled={li === unit.lessons.length - 1 || !!busy}
                      onClick={() => onMoveLesson(li, li + 1)}
                    />
                    <IconButton icon={Pencil} label="Edit lesson" onClick={() => setEditing({ kind: 'lesson', lessonId: lesson.id })} />
                    <IconButton
                      icon={Trash2}
                      label="Delete lesson"
                      tone="danger"
                      disabled={busy === `lesson-del-${lesson.id}`}
                      onClick={() => onDeleteLesson(lesson)}
                    />
                  </div>
                )}
              </div>
              {playing === lesson.id && lesson.youtubeVideoId && (
                <div className="mt-3 max-w-2xl sm:ml-8">
                  <VideoEmbed videoId={lesson.youtubeVideoId} title={lesson.title} />
                </div>
              )}
            </li>
          ),
        )}
        {unit.lessons.length === 0 && !adding && (
          <li className="px-5 py-8 text-center text-sm text-slate-500">No lessons in this unit yet.</li>
        )}
      </ul>

      {edit && (
        <div className="border-t border-slate-200/70 p-4 sm:px-5">
          {adding ? (
            <LessonForm submitLabel="Add lesson" onCancel={() => setEditing(null)} onSubmit={onAddLesson} />
          ) : (
            <Button variant="secondary" size="sm" icon={Plus} onClick={() => setEditing({ kind: 'new-lesson', unitId: unit.id })}>
              Add lesson
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

function UnitForm({
  initial,
  suggestedNumber,
  takenNumbers,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: { title: string; position: number; priceCents: number; hasHandout: boolean };
  /** Pre-filled for a new unit: one after the highest number. */
  suggestedNumber?: number;
  /** Numbers the other units already use. */
  takenNumbers: number[];
  submitLabel: string;
  onSubmit: (input: UnitInput) => Promise<void>;
  onCancel: () => void;
}) {
  const [number, setNumber] = useState(String(initial?.position ?? suggestedNumber ?? ''));
  const [title, setTitle] = useState(initial?.title ?? '');
  // Paid / Free switch instead of "0 = free": new units start as Paid; existing 0-price units open as Free.
  const [pricing, setPricing] = useState<'paid' | 'free'>(initial?.priceCents === 0 ? 'free' : 'paid');
  const [price, setPrice] = useState(initial && initial.priceCents > 0 ? String(initial.priceCents / 100) : '');
  const [hasHandout, setHasHandout] = useState(initial?.hasHandout ?? false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [loading, setLoading] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const typed = number.trim();
    const free = pricing === 'free';
    const { data, errors } = validate(unitSchema, {
      number: typed || undefined,
      title,
      priceCents: free ? 0 : toCents(price),
      hasHandout,
    });
    if (!free && !errors.priceCents && data?.priceCents === 0) errors.priceCents = 'Enter a price above 0, or choose Free';
    const n = unitNumber.safeParse(typed);
    if (!typed) errors.number = 'Enter the unit number';
    else if (n.success && takenNumbers.includes(n.data)) errors.number = `Unit ${n.data} already exists`;
    setErrors(errors);
    if (!data || Object.values(errors).some(Boolean)) return;
    setLoading(true);
    await onSubmit(data);
    setLoading(false);
  }

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      <div className="grid gap-3 sm:grid-cols-[7.5rem_minmax(0,1fr)]">
        <Field
          label="Unit number"
          inputMode="numeric"
          placeholder="e.g. 8"
          hint="Sets the order"
          value={number}
          onChange={(e) => setNumber(e.target.value)}
          error={errors.number}
          autoFocus
        />
        <Field
          label="Unit name"
          placeholder="e.g. Algebra"
          hint="Name only, without “Unit 8”"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          error={errors.title}
        />
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="space-y-1.5">
          <span className="block text-sm font-medium text-slate-700">Price</span>
          <PricingToggle
            value={pricing}
            onChange={(v) => {
              setPricing(v);
              setErrors((e) => ({ ...e, priceCents: undefined }));
            }}
          />
        </div>
        {pricing === 'paid' ? (
          <Field
            key="amount"
            label="Amount (LKR)"
            inputMode="decimal"
            placeholder="e.g. 1500"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            error={errors.priceCents}
            className="motion-safe:animate-rise sm:w-44"
          />
        ) : (
          <p key="free" className="text-sm text-slate-500 motion-safe:animate-rise sm:mt-[2.45rem]">
            Every signed-in student can watch this unit.
          </p>
        )}
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <label className="flex cursor-pointer items-start gap-2.5 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={hasHandout}
            onChange={(e) => setHasHandout(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
          />
          <span>
            <span className="font-medium">Printed handout</span>
            <span className="block text-xs text-slate-500">Students who buy this unit can ask for a printed copy to be posted to them.</span>
          </span>
        </label>
        <div className="flex shrink-0 gap-2">
          <Button type="submit" loading={loading}>
            {submitLabel}
          </Button>
          <Button type="button" variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </div>
    </form>
  );
}

/** Paid / Free switch: a pill slides across and changes colour (ocean for Paid, green for Free). */
function PricingToggle({ value, onChange }: { value: 'paid' | 'free'; onChange: (v: 'paid' | 'free') => void }) {
  const free = value === 'free';
  return (
    <div
      role="radiogroup"
      aria-label="Price"
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          onChange(e.key === 'ArrowLeft' ? 'paid' : 'free');
        }
      }}
      className="relative grid h-11 w-44 grid-cols-2 rounded-full bg-slate-200/70 p-1"
    >
      <span
        aria-hidden
        className={cn(
          'absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full shadow-sm transition-[transform,background-color] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none',
          free ? 'translate-x-full bg-emerald-500' : 'translate-x-0 bg-brand-600',
        )}
      />
      {(['paid', 'free'] as const).map((v) => {
        const active = value === v;
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(v)}
            className={cn(
              'relative z-10 rounded-full text-sm font-semibold transition-colors duration-300',
              active ? 'text-white' : 'text-slate-600 hover:text-slate-900',
            )}
          >
            {v === 'paid' ? 'Paid' : 'Free'}
          </button>
        );
      })}
    </div>
  );
}

/** "Move to position" picker: jump straight to any place in the list. */
function PositionSelect({
  label,
  noun,
  index,
  count,
  disabled,
  onChange,
}: {
  label: string;
  noun: string;
  index: number;
  count: number;
  disabled?: boolean;
  onChange: (to: number) => void;
}) {
  if (count < 2) return null;
  return (
    <Dropdown
      label={label}
      size="sm"
      align="right"
      className="mr-1"
      value={String(index)}
      disabled={disabled}
      buttonText={`${noun} ${index + 1}`}
      onChange={(v) => onChange(Number(v))}
      options={Array.from({ length: count }, (_, i) => ({
        value: String(i),
        label: i === index ? `${noun} ${i + 1} (here)` : `Move to ${i + 1}`,
      }))}
    />
  );
}

function IconButton({
  icon: Icon,
  label,
  disabled,
  onClick,
  tone,
  className,
}: {
  icon: LucideIcon;
  label: string;
  disabled?: boolean;
  onClick: () => void;
  tone?: 'danger';
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition',
        tone === 'danger' ? 'hover:bg-red-50 hover:text-red-600' : 'hover:bg-slate-100 hover:text-slate-900',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30',
        'disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent',
        className,
      )}
    >
      <Icon className="h-4 w-4" aria-hidden />
    </button>
  );
}

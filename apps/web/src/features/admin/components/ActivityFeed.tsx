'use client';

import { ACTIVITY_ACTION_LABEL, type ActivityEntry, type Role } from '@lms/shared';
import {
  BookOpen,
  CreditCard,
  FileVideo,
  KeyRound,
  Layers,
  Megaphone,
  PlayCircle,
  UserCog,
  type LucideIcon,
} from 'lucide-react';
import { Avatar, Badge } from '@/components/ui';
import { ROLE_LABEL } from '@/lib/auth';
import { cn } from '@/lib/utils';

const ROLE_TONE: Record<Role, 'brand' | 'amber' | 'green' | 'slate'> = {
  SUPER_ADMIN: 'slate',
  ADMIN: 'brand',
  TEACHER: 'amber',
  STUDENT: 'green',
};

export function RoleBadge({ role }: { role: Role }) {
  return <Badge tone={ROLE_TONE[role]}>{ROLE_LABEL[role]}</Badge>;
}

function iconFor(action: string): { icon: LucideIcon; tint: string } {
  if (action.startsWith('lesson.')) return { icon: FileVideo, tint: 'bg-sky-50 text-sky-600' };
  if (action.startsWith('unit.')) return { icon: Layers, tint: 'bg-indigo-50 text-indigo-600' };
  if (action.startsWith('course.')) return { icon: BookOpen, tint: 'bg-brand-50 text-brand-600' };
  if (action.startsWith('announcement.')) return { icon: Megaphone, tint: 'bg-amber-50 text-amber-600' };
  if (action.startsWith('payment.') || action.startsWith('enrollment.') || action.startsWith('settings.'))
    return { icon: CreditCard, tint: 'bg-emerald-50 text-emerald-600' };
  if (action.startsWith('user.')) return { icon: UserCog, tint: 'bg-rose-50 text-rose-600' };
  if (action.startsWith('video.')) return { icon: PlayCircle, tint: 'bg-slate-100 text-slate-600' };
  return { icon: KeyRound, tint: 'bg-slate-100 text-slate-600' };
}

const str = (v: unknown) => (typeof v === 'string' && v ? v : null);

/** "added a lesson “Limits” to Unit 1 in “Combined Maths”" — the part after the actor's name. */
function describe(e: ActivityEntry, showCourse: boolean): { verb: string; object: string | null; context: string | null } {
  const d = e.details;
  const verb = ACTIVITY_ACTION_LABEL[e.action] ?? e.action.replace(/[._]/g, ' ');
  const course = showCourse ? str(d.courseTitle) : null;

  switch (e.action) {
    case 'course.teacher_changed':
      return {
        verb: 'changed the teacher',
        object: str(d.teacherName) ? `to ${d.teacherName}${str(d.fromTeacherName) ? ` (was ${d.fromTeacherName})` : ''}` : null,
        context: course ? `of “${course}”` : null,
      };
    case 'course.updated':
      return { verb, object: str(d.fields) ? `(${d.fields})` : null, context: course ? `of “${course}”` : null };
    case 'unit.updated': {
      const name = str(d.unitTitle) ? `“${d.unitTitle}”` : 'a unit';
      const renamed = str(d.fromUnitTitle) && d.fromUnitTitle !== d.unitTitle ? ` (was “${d.fromUnitTitle}”)` : '';
      const context = course ? `in “${course}”` : null;
      if (typeof d.fromUnitNumber === 'number' && typeof d.unitNumber === 'number') {
        return { verb: 'moved', object: `${name} from Unit ${d.fromUnitNumber} to Unit ${d.unitNumber}${renamed}`, context };
      }
      // Older entries have no fromUnitTitle; price or handout changes keep the same title.
      return { verb: renamed || !str(d.fromUnitTitle) ? verb : 'edited a unit', object: `${name}${renamed}`, context };
    }
    case 'lesson.updated':
      return {
        verb: d.videoChanged ? (d.hasVideo ? 'changed the video of' : 'removed the video from') : 'edited',
        object: str(d.lessonTitle) ? `lesson “${d.lessonTitle}”` : 'a lesson',
        context: course ? `in “${course}”` : null,
      };
  }
  if (e.action.startsWith('course.')) {
    // "published “Combined Maths”" in feeds; "published the course" inside the course's own history.
    return course ? { verb: verb.replace(/ the course$/, ''), object: `“${course}”`, context: null } : { verb, object: null, context: null };
  }
  if (e.action.startsWith('lesson.') || e.action.startsWith('unit.')) {
    const object = str(d.lessonTitle) ? `“${d.lessonTitle}”` : str(d.unitTitle) && e.action.startsWith('unit.') ? `“${d.unitTitle}”` : null;
    return { verb, object, context: course ? `in “${course}”` : null };
  }
  if (e.action.startsWith('announcement.')) {
    return {
      verb,
      object: str(d.announcementTitle) ? `“${d.announcementTitle}”` : null,
      context: str(d.authorName) ? `by ${d.authorName}` : null,
    };
  }
  return { verb, object: null, context: null };
}

export function timeAgo(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} d ago`;
  return new Date(iso).toLocaleDateString('en-LK', { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * Who did what: each row shows the person, their role (Admin / Teacher / …), the action and when.
 * `showCourse` adds the course name (off inside a course's own history).
 */
export function ActivityFeed({
  entries,
  showCourse = true,
  compact,
  empty = 'Nothing has happened yet.',
}: {
  entries: ActivityEntry[];
  showCourse?: boolean;
  compact?: boolean;
  empty?: string;
}) {
  if (entries.length === 0) {
    return <p className="rounded-xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">{empty}</p>;
  }
  return (
    <ol className="divide-y divide-slate-200/70">
      {entries.map((e) => {
        const { icon: Icon, tint } = iconFor(e.action);
        const { verb, object, context } = describe(e, showCourse);
        return (
          <li key={e.id} className={cn('flex gap-3', compact ? 'py-3' : 'py-3.5')}>
            <span className={cn('mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', tint)}>
              <Icon className="h-4 w-4" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm leading-relaxed text-slate-600">
                {e.actor ? (
                  <span className="font-semibold text-slate-900">{e.actor.name}</span>
                ) : (
                  <span className="font-semibold text-slate-900">Someone</span>
                )}{' '}
                {e.actor && (
                  <span className="mr-1 inline-block align-middle">
                    <RoleBadge role={e.actor.role} />
                  </span>
                )}
                {verb}
                {object && <span className="font-medium text-slate-900"> {object}</span>}
                {context && <> {context}</>}
              </p>
              <p className="mt-0.5 text-xs text-slate-400" title={new Date(e.createdAt).toLocaleString('en-LK')}>
                {timeAgo(e.createdAt)}
              </p>
            </div>
            {!compact && e.actor && <Avatar name={e.actor.name} size="sm" className="mt-0.5 hidden sm:inline-flex" />}
          </li>
        );
      })}
    </ol>
  );
}

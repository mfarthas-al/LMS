'use client';

import { formatLkr, MEDIUM_LABEL, type CatalogCourse } from '@lms/shared';
import { ArrowRight, Clock, Layers, PlayCircle, Users } from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/components/auth/AuthProvider';
import { Avatar, Badge } from '@/components/ui';
import { useSaved } from '@/features/extras/saved';
import { formatDuration, Rating, SaveButton } from '@/features/extras/widgets';
import { CourseCover } from './CourseCover';

export function ViewerBadge({ course }: { course: CatalogCourse }) {
  switch (course.viewer.status) {
    case 'enrolled':
      return (
        <Badge tone="green" dot>
          Enrolled
        </Badge>
      );
    case 'pending':
      return (
        <Badge tone="amber" dot>
          Payment in review
        </Badge>
      );
    case 'rejected':
      return (
        <Badge tone="red" dot>
          Payment rejected
        </Badge>
      );
    default:
      return null;
  }
}

/** "Grade 11 · Mathematics · Sinhala" */
export function courseMeta(course: Pick<CatalogCourse, 'grade' | 'subject' | 'medium'>) {
  return [course.grade, course.subject, course.medium && MEDIUM_LABEL[course.medium]].filter(Boolean).join(' · ');
}

function actionLabel(course: CatalogCourse) {
  switch (course.viewer.status) {
    case 'enrolled':
      return course.viewer.firstLessonId ? 'Continue learning' : 'View subject';
    case 'pending':
      return 'View status';
    case 'rejected':
      return 'Upload new slip';
    default:
      return 'View subject';
  }
}

/** Course card for the student catalogue and "My courses". */
export function CatalogCard({ course, href }: { course: CatalogCourse; href: string }) {
  const enrolled = course.viewer.status === 'enrolled';
  const { user } = useAuth();
  const saved = useSaved(user?.id);
  const duration = formatDuration(course.durationSeconds);
  return (
    <Link
      href={href}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
    >
      <div className="relative">
        <CourseCover
          id={course.id}
          title={course.title}
          subject={course.subject}
          grade={course.grade}
          className="aspect-[16/9] w-full"
        />
        <div className="absolute left-3 top-3">
          <ViewerBadge course={course} />
        </div>
        <SaveButton saved={saved.isSaved(course.id)} onToggle={() => saved.toggle(course.id)} className="absolute right-3 top-3" />
      </div>

      <div className="flex flex-1 flex-col p-5">
        {courseMeta(course) && (
          <p className="truncate text-xs font-medium uppercase tracking-[0.06em] text-slate-500">{courseMeta(course)}</p>
        )}
        <h3 className="mt-1.5 line-clamp-2 text-[15px] font-semibold leading-snug text-slate-900 group-hover:text-brand-700">
          {course.title}
        </h3>
        <div className="mt-3 flex items-center justify-between gap-2 text-sm text-slate-600">
          <span className="flex min-w-0 items-center gap-2">
            <Avatar name={course.teacher.name} size="sm" />
            <span className="truncate">{course.teacher.name}</span>
          </span>
          <Rating />
        </div>

        <div className="mb-5 mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <Layers className="h-3.5 w-3.5" aria-hidden />
            {course.unitCount} unit{course.unitCount === 1 ? '' : 's'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <PlayCircle className="h-3.5 w-3.5" aria-hidden />
            {course.lessonCount} lesson{course.lessonCount === 1 ? '' : 's'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5" aria-hidden />
            {course.enrolledCount ?? 0} enrolled
          </span>
          {duration && (
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" aria-hidden />
              {duration}
            </span>
          )}
        </div>

        <div className="mt-auto flex items-center justify-between gap-3 border-t border-slate-200/70 pt-4">
          {enrolled ? (
            <span className="text-sm font-medium text-emerald-700">Full access</span>
          ) : (
            <span className="text-[15px] font-bold text-slate-900">{course.priceCents === 0 ? 'Free' : course.fromUnitPriceCents != null && course.unitCount > 1 ? `from ${formatLkr(course.fromUnitPriceCents)} / unit` : formatLkr(course.priceCents)}</span>
          )}
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600">
            {actionLabel(course)}
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </span>
        </div>
      </div>
    </Link>
  );
}

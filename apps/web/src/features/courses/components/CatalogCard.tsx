import { formatLkr, MEDIUM_LABEL, type CatalogCourse } from '@lms/shared';
import Link from 'next/link';
import { Badge } from '@/components/ui';

export function ViewerBadge({ course }: { course: CatalogCourse }) {
  switch (course.viewer.status) {
    case 'enrolled':
      return <Badge tone="green">Enrolled</Badge>;
    case 'pending':
      return <Badge tone="amber">Payment in review</Badge>;
    case 'rejected':
      return <Badge tone="slate">Payment rejected</Badge>;
    default:
      return null;
  }
}

/** Course card for the student catalogue and "My courses". */
export function CatalogCard({ course, href }: { course: CatalogCourse; href: string }) {
  return (
    <Link
      href={href}
      className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-indigo-300 hover:shadow-sm"
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="line-clamp-2 font-semibold text-slate-900">{course.title}</h3>
        <ViewerBadge course={course} />
      </div>
      <p className="mt-1 text-sm text-slate-500">
        {[course.grade, course.subject, course.medium && MEDIUM_LABEL[course.medium]].filter(Boolean).join(' · ') || '—'}
      </p>
      <p className="mt-1 text-sm text-slate-500">by {course.teacher.name}</p>
      <div className="mt-auto flex items-center justify-between pt-4 text-sm">
        <span className="text-slate-500">
          {course.lessonCount} lesson{course.lessonCount === 1 ? '' : 's'}
        </span>
        <span className="font-semibold text-slate-900">{formatLkr(course.priceCents)}</span>
      </div>
    </Link>
  );
}

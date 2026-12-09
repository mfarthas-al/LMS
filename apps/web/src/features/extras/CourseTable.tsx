'use client';

import { formatLkr, type CatalogCourse } from '@lms/shared';
import { Clock, PlayCircle, Users } from 'lucide-react';
import Link from 'next/link';
import { buttonClass } from '@/components/button-class';
import { CourseCover } from '@/features/courses/components/CourseCover';
import { formatDuration, Rating } from './widgets';

/** Rich course table (cover, teacher, lessons, duration, price, enrolled, rating, action). */
export function CourseTable({
  courses,
  hrefFor,
  actionFor,
}: {
  courses: CatalogCourse[];
  hrefFor: (c: CatalogCourse) => string;
  actionFor?: (c: CatalogCourse) => string;
}) {
  return (
    <div className="scrollbar-thin overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 [&_th]:px-3 [&_th]:pb-3 [&_th]:font-medium">
            <th className="!pl-0">Subject name</th>
            <th className="hidden md:table-cell">Lessons</th>
            <th className="hidden xl:table-cell">Duration</th>
            <th className="hidden sm:table-cell">Price</th>
            <th className="hidden lg:table-cell">Students</th>
            <th className="hidden lg:table-cell">Reviews</th>
            <th className="!pr-0 text-right">
              <span className="sr-only">Action</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200/60">
          {courses.map((c) => (
            <tr key={c.id} className="[&_td]:px-3 [&_td]:py-3.5">
              <td className="!pl-0">
                <Link href={hrefFor(c)} className="group flex items-center gap-4">
                  <CourseCover
                    id={c.id}
                    title={c.title}
                    subject={c.subject}
                    grade={c.grade}
                    size="sm"
                    className="hidden h-14 w-[5.5rem] shrink-0 rounded-xl sm:block"
                  />
                  <span className="min-w-0">
                    <span className="block font-semibold leading-snug text-slate-900 group-hover:text-brand-700">{c.title}</span>
                    <span className="mt-0.5 block truncate text-xs text-slate-500">{c.teacher.name}</span>
                  </span>
                </Link>
              </td>
              <td className="hidden whitespace-nowrap text-slate-700 md:table-cell">
                <span className="inline-flex items-center gap-1.5">
                  <PlayCircle className="h-4 w-4 text-brand-500" aria-hidden />
                  {c.lessonCount}
                </span>
              </td>
              <td className="hidden whitespace-nowrap text-slate-700 xl:table-cell">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-rose-500" aria-hidden />
                  {formatDuration(c.durationSeconds) ?? '—'}
                </span>
              </td>
              <td className="hidden whitespace-nowrap font-semibold text-slate-900 sm:table-cell">
                {c.priceCents === 0 ? 'Free' : c.fromUnitPriceCents != null && c.unitCount > 1 ? `from ${formatLkr(c.fromUnitPriceCents)} / unit` : formatLkr(c.priceCents)}
              </td>
              <td className="hidden whitespace-nowrap text-slate-700 lg:table-cell">
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-4 w-4 text-sky-500" aria-hidden />
                  {c.enrolledCount ?? 0}
                </span>
              </td>
              <td className="hidden lg:table-cell">
                <Rating />
              </td>
              <td className="!pr-0 text-right">
                <Link href={hrefFor(c)} className={buttonClass('primary', 'sm', 'px-4')}>
                  {actionFor?.(c) ?? 'View subject'}
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

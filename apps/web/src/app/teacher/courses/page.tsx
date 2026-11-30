import Link from 'next/link';
import { CourseList } from '@/features/courses/components/CourseList';

export default function Page() {
  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">My courses</h1>
          <p className="mt-1 text-sm text-slate-600">Create courses, add units and lessons, then publish.</p>
        </div>
        <Link
          href="/teacher/courses/new"
          className="shrink-0 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          New course
        </Link>
      </div>
      <CourseList basePath="/teacher/courses" />
    </div>
  );
}

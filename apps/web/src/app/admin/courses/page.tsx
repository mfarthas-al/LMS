import { CourseList } from '@/features/courses/components/CourseList';

export default function Page() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Courses</h1>
        <p className="mt-1 text-sm text-slate-600">
          Every teacher’s courses. You can review content and unpublish a course; only its teacher can edit it.
        </p>
      </div>
      <CourseList basePath="/admin/courses" showTeacher />
    </div>
  );
}

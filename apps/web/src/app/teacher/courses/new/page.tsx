'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CourseDetailsForm } from '@/features/courses/components/CourseDetailsForm';
import { coursesApi } from '@/lib/api';

export default function Page() {
  const router = useRouter();
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href="/teacher/courses" className="text-sm font-medium text-indigo-600 hover:text-indigo-700">
        ← My courses
      </Link>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">New course</h1>
        <p className="mt-1 text-sm text-slate-600">
          It starts as a draft. You’ll add units and lessons next, then publish when it’s ready.
        </p>
      </div>
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <CourseDetailsForm
          submitLabel="Create course"
          onCancel={() => router.push('/teacher/courses')}
          onSubmit={async (input) => {
            const course = await coursesApi.create(input);
            router.replace(`/teacher/courses/${course.id}`);
          }}
        />
      </section>
    </div>
  );
}

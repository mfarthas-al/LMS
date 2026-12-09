'use client';

import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Card, PageHeader } from '@/components/ui';
import { CourseDetailsForm } from '@/features/courses/components/CourseDetailsForm';
import { useTeacherOptions } from '@/features/courses/hooks/useTeacherOptions';
import { coursesApi } from '@/lib/api';

export default function Page() {
  const router = useRouter();
  const teachers = useTeacherOptions(true);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        back={
          <Link
            href="/admin/courses"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Subjects
          </Link>
        }
        title="New subject"
        description="Create a subject for a teacher. It starts as a draft; add units and lessons next, then publish. It’s recorded as created by you."
      />
      <Card>
        <CourseDetailsForm
          teachers={teachers}
          submitLabel="Create subject"
          onCancel={() => router.push('/admin/courses')}
          onSubmit={async (input) => {
            const course = await coursesApi.create(input);
            router.replace(`/admin/courses/${course.id}`);
          }}
        />
      </Card>
    </div>
  );
}

'use client';

import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Card, PageHeader } from '@/components/ui';
import { CourseDetailsForm } from '@/features/courses/components/CourseDetailsForm';
import { coursesApi } from '@/lib/api';

export default function Page() {
  const router = useRouter();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        back={
          <Link
            href="/teacher/courses"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            My subjects
          </Link>
        }
        title="New subject"
        description="It starts as a draft. You’ll add units and lessons next, then publish when it’s ready."
      />
      <Card>
        <CourseDetailsForm
          submitLabel="Create subject"
          onCancel={() => router.push('/teacher/courses')}
          onSubmit={async (input) => {
            const course = await coursesApi.create(input);
            router.replace(`/teacher/courses/${course.id}`);
          }}
        />
      </Card>
    </div>
  );
}

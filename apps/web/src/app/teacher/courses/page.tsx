import { Plus } from 'lucide-react';
import Link from 'next/link';
import { buttonClass } from '@/components/button-class';
import { PageHeader } from '@/components/ui';
import { CourseList } from '@/features/courses/components/CourseList';

export default function Page() {
  return (
    <>
      <PageHeader
        title="My courses"
        description="Create courses, add units and lessons, then publish."
        actions={
          <Link href="/teacher/courses/new" className={buttonClass('primary')}>
            <Plus className="h-4 w-4" aria-hidden />
            New course
          </Link>
        }
      />
      <CourseList basePath="/teacher/courses" />
    </>
  );
}

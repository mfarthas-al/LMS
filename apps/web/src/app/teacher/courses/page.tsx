import { Plus } from 'lucide-react';
import Link from 'next/link';
import { buttonClass } from '@/components/button-class';
import { PageHeader } from '@/components/ui';
import { CourseList } from '@/features/courses/components/CourseList';

export default function Page() {
  return (
    <>
      <PageHeader
        title="My subjects"
        description="Create subjects, add units and lessons, then publish."
        actions={
          <Link href="/teacher/courses/new" className={buttonClass('primary')}>
            <Plus className="h-4 w-4" aria-hidden />
            New subject
          </Link>
        }
      />
      <CourseList basePath="/teacher/courses" />
    </>
  );
}

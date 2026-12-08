import { Plus } from 'lucide-react';
import Link from 'next/link';
import { buttonClass } from '@/components/button-class';
import { PageHeader } from '@/components/ui';
import { CourseList } from '@/features/courses/components/CourseList';

export default function Page() {
  return (
    <>
      <PageHeader
        title="Courses"
        description="Every teacher’s courses. You can create, edit and publish any course; each change is recorded with your name."
        actions={
          <Link href="/admin/courses/new" className={buttonClass('primary')}>
            <Plus className="h-4 w-4" aria-hidden />
            New course
          </Link>
        }
      />
      <CourseList basePath="/admin/courses" showTeacher />
    </>
  );
}

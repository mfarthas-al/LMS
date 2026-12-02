import { PageHeader } from '@/components/ui';
import { CourseList } from '@/features/courses/components/CourseList';

export default function Page() {
  return (
    <>
      <PageHeader
        title="Courses"
        description="Every teacher’s courses. You can review content and unpublish a course; only its teacher can edit it."
      />
      <CourseList basePath="/admin/courses" showTeacher />
    </>
  );
}

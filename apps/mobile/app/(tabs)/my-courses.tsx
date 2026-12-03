import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { enrollApi } from '@/lib/api';
import { apiErrors } from '@/lib/errors';
import { Alert, Button, Empty, Loading, Screen } from '@/ui/components';
import { CourseCard } from '@/ui/CourseCard';

export default function MyCoursesScreen() {
  const router = useRouter();
  const courses = useQuery({ queryKey: ['my-courses'], queryFn: enrollApi.myCourses });

  return (
    <Screen refreshing={courses.isRefetching} onRefresh={() => void courses.refetch()}>
      <Alert>{courses.error ? apiErrors(courses.error).message : null}</Alert>
      {courses.isLoading && <Loading />}
      {courses.data?.length === 0 && (
        <Empty
          icon="play-circle-outline"
          title="You haven’t enrolled yet"
          text="Courses you enroll in appear here."
          action={<Button title="Browse courses" icon="search" onPress={() => router.push('/courses')} />}
        />
      )}
      {courses.data?.map((c) => <CourseCard key={c.id} course={c} continueLearning />)}
    </Screen>
  );
}

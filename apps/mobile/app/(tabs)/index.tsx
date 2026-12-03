import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';
import { useAuth } from '@/auth/AuthProvider';
import { enrollApi } from '@/lib/api';
import { apiErrors } from '@/lib/errors';
import { Alert, Button, Empty, Screen, styles } from '@/ui/components';
import { CourseCard } from '@/ui/CourseCard';
import { space } from '@/ui/theme';

export default function HomeScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const courses = useQuery({ queryKey: ['my-courses'], queryFn: enrollApi.myCourses });
  const payments = useQuery({ queryKey: ['my-payments'], queryFn: enrollApi.myPayments });
  const pending = payments.data?.filter((p) => p.status === 'PENDING_REVIEW').length ?? 0;

  return (
    <Screen
      refreshing={courses.isRefetching || payments.isRefetching}
      onRefresh={() => {
        void courses.refetch();
        void payments.refetch();
      }}
    >
      <Text style={styles.title}>Hi, {user?.name.split(' ')[0]} 👋</Text>
      <Text style={[styles.sub, { marginBottom: space(5) }]}>Pick up where you left off.</Text>

      {pending > 0 && (
        <Alert kind="warning">
          {pending === 1 ? 'Your bank slip is' : `${pending} bank slips are`} being checked. The course unlocks as soon as an
          admin approves it.
        </Alert>
      )}

      <Text style={[styles.h3, { marginBottom: space(3) }]}>Continue learning</Text>
      <Alert>{courses.error ? apiErrors(courses.error).message : null}</Alert>
      {courses.data?.length === 0 && (
        <Empty
          icon="library-outline"
          title="No courses yet"
          text="Browse the catalogue, watch free previews and enroll."
          action={<Button title="Browse courses" icon="search" onPress={() => router.push('/courses')} />}
        />
      )}
      {courses.data?.slice(0, 3).map((c) => <CourseCard key={c.id} course={c} continueLearning />)}
      {(courses.data?.length ?? 0) > 3 && (
        <Button title="See all my courses" variant="ghost" onPress={() => router.push('/my-courses')} />
      )}
      {courses.data && courses.data.length > 0 && (
        <View style={{ marginTop: space(3) }}>
          <Button title="Browse more courses" variant="secondary" icon="search" onPress={() => router.push('/courses')} />
        </View>
      )}
    </Screen>
  );
}

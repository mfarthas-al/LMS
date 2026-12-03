import { Ionicons } from '@expo/vector-icons';
import { formatLkr } from '@lms/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { enrollApi } from '@/lib/api';
import { apiErrors } from '@/lib/errors';
import { Alert, Badge, Button, Card, Loading, Screen, styles } from '@/ui/components';
import { courseMeta, ViewerBadge } from '@/ui/CourseCard';
import { colors, space } from '@/ui/theme';

export default function CourseScreen() {
  const { courseId } = useLocalSearchParams<{ courseId: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const course = useQuery({ queryKey: ['course', courseId], queryFn: () => enrollApi.course(courseId) });

  const enrollFree = useMutation({
    mutationFn: () => enrollApi.enrollFree(courseId),
    onSuccess: (updated) => {
      queryClient.setQueryData(['course', courseId], updated);
      void queryClient.invalidateQueries({ queryKey: ['my-courses'] });
      void queryClient.invalidateQueries({ queryKey: ['catalog'] });
      if (updated.viewer.firstLessonId) router.push(`/lesson/${updated.viewer.firstLessonId}`);
    },
  });

  if (course.isLoading) return <Loading />;
  if (!course.data) {
    return (
      <Screen>
        <Alert>{course.error ? apiErrors(course.error).message : 'Course not found'}</Alert>
      </Screen>
    );
  }

  const c = course.data;
  const v = c.viewer;
  const free = c.priceCents === 0;
  const lessonCount = c.units.reduce((n, u) => n + u.lessons.length, 0);

  return (
    <Screen refreshing={course.isRefetching} onRefresh={() => void course.refetch()}>
      <Stack.Screen options={{ title: c.title }} />

      <Card>
        {courseMeta(c) ? <Text style={{ fontSize: 12, fontWeight: '600', color: colors.muted }}>{courseMeta(c).toUpperCase()}</Text> : null}
        <Text style={[styles.title, { fontSize: 22, marginTop: space(1) }]}>{c.title}</Text>
        <Text style={styles.sub}>by {c.teacher.name}</Text>
        <View style={{ marginTop: space(3) }}>
          <ViewerBadge course={c} />
        </View>
        {c.description ? <Text style={[styles.body, { marginTop: space(3) }]}>{c.description}</Text> : null}
      </Card>

      {/* What to do next */}
      <Card>
        <Text style={{ fontSize: 26, fontWeight: '700', color: colors.text }}>{formatLkr(c.priceCents)}</Text>
        {!free && <Text style={[styles.sub, { marginBottom: space(3) }]}>One payment · full course access</Text>}
        <Alert>{enrollFree.error ? apiErrors(enrollFree.error).message : null}</Alert>

        {v.status === 'enrolled' && (
          <>
            <Alert kind="success">You’re enrolled in this course.</Alert>
            {v.firstLessonId && <Button title="Start learning" icon="play" onPress={() => router.push(`/lesson/${v.firstLessonId}`)} />}
          </>
        )}
        {v.status === 'pending' && (
          <Alert kind="warning">Your bank slip is being checked. You’ll get access as soon as an admin approves it.</Alert>
        )}
        {v.status === 'rejected' && (
          <Alert>Your last slip was rejected{v.rejectReason ? `: ${v.rejectReason}` : '.'} You can upload a new one.</Alert>
        )}
        {(v.status === 'none' || v.status === 'rejected') &&
          (free ? (
            <Button title="Enroll for free" onPress={() => enrollFree.mutate()} loading={enrollFree.isPending} />
          ) : (
            <Button
              title={v.status === 'rejected' ? 'Upload a new slip' : 'Enroll — pay by bank slip'}
              icon="card-outline"
              onPress={() => router.push(`/checkout/${c.id}`)}
            />
          ))}
        {v.status !== 'enrolled' && v.firstLessonId && (
          <Button
            title="Watch free preview"
            variant="secondary"
            icon="play-circle-outline"
            onPress={() => router.push(`/lesson/${v.firstLessonId}`)}
            style={{ marginTop: space(3) }}
          />
        )}
      </Card>

      <Text style={[styles.h3, { marginTop: space(2), marginBottom: space(1) }]}>Course content</Text>
      <Text style={[styles.sub, { marginBottom: space(3), marginTop: 0 }]}>
        {c.units.length} unit{c.units.length === 1 ? '' : 's'} · {lessonCount} lesson{lessonCount === 1 ? '' : 's'}
      </Text>
      {c.units.map((u, ui) => (
        <Card key={u.id}>
          <Text style={{ fontSize: 12, fontWeight: '600', color: colors.faint }}>UNIT {ui + 1}</Text>
          <Text style={[styles.h3, { marginBottom: space(2) }]}>{u.title}</Text>
          {u.lessons.map((l) => {
            const open = l.hasVideo && (v.status === 'enrolled' || l.isFreePreview);
            return (
              <Pressable
                key={l.id}
                disabled={!open}
                onPress={() => router.push(`/lesson/${l.id}`)}
                style={({ pressed }) => [
                  { flexDirection: 'row', alignItems: 'center', gap: space(3), paddingVertical: space(2.5) },
                  pressed && { opacity: 0.6 },
                ]}
              >
                <Ionicons name={open ? 'play-circle' : 'lock-closed'} size={20} color={open ? colors.brand : colors.faint} />
                <Text style={{ flex: 1, fontSize: 15, color: open ? colors.text : colors.muted }}>{l.title}</Text>
                {l.isFreePreview && v.status !== 'enrolled' ? <Badge tone="blue">Free</Badge> : null}
              </Pressable>
            );
          })}
        </Card>
      ))}
    </Screen>
  );
}

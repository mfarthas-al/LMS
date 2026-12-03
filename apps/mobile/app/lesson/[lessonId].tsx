import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SecureVideoPlayer } from '@/components/video/SecureVideoPlayer';
import { learnApi } from '@/lib/api';
import { apiErrors } from '@/lib/errors';
import { Alert, Badge, Button, Card, Loading, styles } from '@/ui/components';
import { colors, radius, space } from '@/ui/theme';

export default function LessonScreen() {
  const { lessonId } = useLocalSearchParams<{ lessonId: string }>();
  const router = useRouter();
  const [fullscreen, setFullscreen] = useState(false);
  const lesson = useQuery({ queryKey: ['lesson', lessonId], queryFn: () => learnApi.lesson(lessonId) });

  if (lesson.isLoading) return <Loading />;
  if (!lesson.data) {
    return (
      <View style={{ padding: space(4) }}>
        <Alert>{lesson.error ? apiErrors(lesson.error).message : 'Lesson not found'}</Alert>
      </View>
    );
  }

  const { lesson: l, course, units, access } = lesson.data;

  // One layout for both modes: the player keeps the same place in the tree, so going fullscreen only
  // resizes it (no remount, playback continues). The page below it is hidden while fullscreen.
  return (
    <View style={{ flex: 1, backgroundColor: fullscreen ? '#000' : colors.bg }}>
      <Stack.Screen options={{ title: course.title, headerShown: !fullscreen }} />
      <StatusBar hidden={fullscreen} style="dark" />

      <View style={fullscreen ? { flex: 1 } : { padding: space(4), paddingBottom: 0 }}>
        {access === 'locked' ? (
          <View style={placeholder}>
            <Ionicons name="lock-closed" size={28} color="#fff" />
            <Text style={{ color: '#fff', fontWeight: '600', marginTop: space(2) }}>This lesson is part of the paid course.</Text>
            <Button title="Enroll in this course" variant="secondary" onPress={() => router.push(`/course/${course.id}`)} style={{ marginTop: space(3) }} />
          </View>
        ) : l.hasVideo ? (
          <SecureVideoPlayer key={l.id} lessonId={l.id} title={l.title} fullscreen={fullscreen} onFullscreenChange={setFullscreen} />
        ) : (
          <View style={placeholder}>
            <Text style={{ color: 'rgba(255,255,255,0.8)' }}>The video for this lesson hasn’t been added yet.</Text>
          </View>
        )}
      </View>

      {!fullscreen && (
        <ScrollView contentContainerStyle={{ padding: space(4), paddingBottom: space(10) }}>
          <Text style={[styles.title, { fontSize: 20 }]}>{l.title}</Text>
          {access === 'free_preview' && (
            <View style={{ marginTop: space(2) }}>
              <Badge tone="blue">Free preview</Badge>
            </View>
          )}
          {l.description ? <Text style={[styles.body, { marginTop: space(3) }]}>{l.description}</Text> : null}
          <Text style={[styles.sub, { fontSize: 12, marginTop: space(3) }]}>
            Videos are for your own use. Each video shows your name and account, and screenshots and screen
            recordings are blocked.
          </Text>

          <Text style={[styles.h3, { marginTop: space(6), marginBottom: space(3) }]}>Course content</Text>
          {units.map((u, ui) => (
            <Card key={u.id}>
              <Text style={{ fontSize: 12, fontWeight: '600', color: colors.faint }}>UNIT {ui + 1}</Text>
              <Text style={[styles.h3, { marginBottom: space(1) }]}>{u.title}</Text>
              {u.lessons.map((x) => {
                const current = x.id === l.id;
                return (
                  <Pressable
                    key={x.id}
                    disabled={x.locked || current}
                    onPress={() => router.replace(`/lesson/${x.id}`)}
                    style={({ pressed }) => [
                      { flexDirection: 'row', alignItems: 'center', gap: space(3), paddingVertical: space(2.5), paddingHorizontal: space(2), borderRadius: radius.sm },
                      current && { backgroundColor: colors.brandSoft },
                      pressed && { opacity: 0.6 },
                    ]}
                  >
                    <Ionicons
                      name={x.locked ? 'lock-closed' : current ? 'play' : 'play-circle-outline'}
                      size={18}
                      color={x.locked ? colors.faint : colors.brand}
                    />
                    <Text style={{ flex: 1, fontSize: 15, color: x.locked ? colors.muted : colors.text, fontWeight: current ? '600' : '400' }}>
                      {x.title}
                    </Text>
                  </Pressable>
                );
              })}
            </Card>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const placeholder = {
  aspectRatio: 16 / 9,
  borderRadius: radius.md,
  backgroundColor: '#0B1020',
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
  padding: space(4),
};

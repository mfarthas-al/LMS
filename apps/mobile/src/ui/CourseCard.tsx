import { Ionicons } from '@expo/vector-icons';
import { formatLkr, MEDIUM_LABEL, type CatalogCourse } from '@lms/shared';
import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { Badge, styles } from './components';
import { colors, space } from './theme';

export function courseMeta(c: Pick<CatalogCourse, 'grade' | 'subject' | 'medium'>) {
  return [c.grade, c.subject, c.medium && MEDIUM_LABEL[c.medium]].filter(Boolean).join(' · ');
}

export function ViewerBadge({ course }: { course: CatalogCourse }) {
  switch (course.viewer.status) {
    case 'enrolled':
      return <Badge tone="green">Enrolled</Badge>;
    case 'pending':
      return <Badge tone="amber">Payment in review</Badge>;
    case 'rejected':
      return <Badge tone="red">Payment rejected</Badge>;
    default:
      return null;
  }
}

/** A deterministic colour per course, like the website's generated covers. */
const COVERS = ['#1D4ED8', '#0E7490', '#7C3AED', '#B45309', '#047857', '#BE185D'];
function coverColor(id: string) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return COVERS[h % COVERS.length]!;
}

/** Course card. `continueLearning` opens the first lesson directly (My courses). */
export function CourseCard({ course, continueLearning }: { course: CatalogCourse; continueLearning?: boolean }) {
  const router = useRouter();
  const enrolled = course.viewer.status === 'enrolled';
  const open = () =>
    continueLearning && course.viewer.firstLessonId
      ? router.push(`/lesson/${course.viewer.firstLessonId}`)
      : router.push(`/course/${course.id}`);

  return (
    <Pressable onPress={open} style={({ pressed }) => [styles.card, { padding: 0, overflow: 'hidden' }, pressed && { opacity: 0.85 }]}>
      <View style={{ height: 6, backgroundColor: coverColor(course.id) }} />
      <View style={{ padding: space(4) }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space(2), alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            {courseMeta(course) ? (
              <Text style={{ fontSize: 12, fontWeight: '600', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.4 }}>
                {courseMeta(course)}
              </Text>
            ) : null}
            <Text style={[styles.h3, { marginTop: space(1) }]} numberOfLines={2}>
              {course.title}
            </Text>
          </View>
          <ViewerBadge course={course} />
        </View>
        <Text style={[styles.sub, { marginTop: space(1.5) }]}>by {course.teacher.name}</Text>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginTop: space(3),
            paddingTop: space(3),
            borderTopWidth: 1,
            borderTopColor: colors.border,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(1) }}>
            <Ionicons name="play-circle-outline" size={16} color={colors.muted} />
            <Text style={{ fontSize: 13, color: colors.muted }}>
              {course.lessonCount} lesson{course.lessonCount === 1 ? '' : 's'}
            </Text>
          </View>
          {enrolled ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(1) }}>
              <Text style={{ fontSize: 14, fontWeight: '600', color: colors.brand }}>
                {continueLearning ? 'Continue' : 'Full access'}
              </Text>
              <Ionicons name="arrow-forward" size={16} color={colors.brand} />
            </View>
          ) : (
            <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{formatLkr(course.priceCents)}</Text>
          )}
        </View>
      </View>
    </Pressable>
  );
}

import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { FeedLessonGroup, StudentFeed } from '@lms/shared';
import { activeEnrollment } from '../../common/course-access';
import { subjectsForStudent } from '../../common/student-match';
import type { RequestUser } from '../../common/types/request-user';
import { PrismaService } from '../../database/prisma.service';
import { audienceWhere, include, SEMINAR_GRACE_MS, toDto } from './announcements.service';

/** How far back "new lesson" cards go. Older ones drop off by themselves. */
export const FEED_WINDOW_DAYS = 14;
const MAX_GROUPS = 6;
const LESSONS_PER_CARD = 3;

/**
 * The student dashboard's "For you" section:
 * - New lessons: lessons that went live in the last FEED_WINDOW_DAYS in subjects for the student's
 *   grade, stream and medium (subjectsForStudent), or in subjects they own, grouped per subject.
 * - Seminars: upcoming seminars for everyone or for the student's level / stream.
 * A closed card stays closed; for lessons, only lessons published after it was closed bring it back.
 */
@Injectable()
export class FeedService {
  constructor(private readonly prisma: PrismaService) {}

  async feed(student: RequestUser, now = new Date()): Promise<StudentFeed> {
    const [me, owned, dismissals] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: student.id }, select: { level: true, stream: true, medium: true } }),
      this.ownedCourseIds(student.id),
      this.prisma.feedDismissal.findMany({ where: { userId: student.id }, select: { key: true, dismissedAt: true } }),
    ]);
    const closed = new Map(dismissals.map((d) => [d.key, d.dismissedAt]));
    const level = me?.level ?? null;
    const stream = me?.stream ?? null;

    const [newLessons, seminars] = await Promise.all([
      this.newLessons({ level, stream, medium: me?.medium ?? null }, owned, closed, now),
      this.prisma.announcement.findMany({
        where: {
          kind: 'SEMINAR',
          eventAt: { gte: new Date(now.getTime() - SEMINAR_GRACE_MS) },
          ...audienceWhere(level, stream),
        },
        include,
        orderBy: { eventAt: 'asc' },
        take: 10,
      }),
    ]);

    return {
      seminars: seminars
        .filter((s) => !closed.has(`seminar:${s.id}`))
        .slice(0, 5)
        .map((s) => ({ ...toDto(s, student), key: `seminar:${s.id}` })),
      newLessons,
    };
  }

  async dismiss(student: RequestUser, key: string): Promise<void> {
    await this.prisma.feedDismissal.upsert({
      where: { userId_key: { userId: student.id, key } },
      create: { userId: student.id, key },
      update: { dismissedAt: new Date() },
    });
  }

  private async newLessons(
    student: { level: string | null; stream: string | null; medium: string | null },
    owned: string[],
    closed: Map<string, Date>,
    now: Date,
  ): Promise<FeedLessonGroup[]> {
    const since = new Date(now.getTime() - FEED_WINDOW_DAYS * 86_400_000);
    const forGrade = subjectsForStudent(student);
    const relevant: Prisma.CourseWhereInput[] = [...(forGrade ? [forGrade] : []), ...(owned.length ? [{ id: { in: owned } }] : [])];
    if (relevant.length === 0) return [];

    const lessons = await this.prisma.lesson.findMany({
      where: {
        publishedAt: { gte: since, lte: now },
        youtubeVideoId: { not: null },
        unit: { course: { isPublished: true, OR: relevant } },
      },
      select: {
        id: true,
        title: true,
        position: true,
        publishedAt: true,
        unit: {
          select: {
            position: true,
            course: { select: { id: true, title: true, publishedAt: true, teacher: { select: { name: true } } } },
          },
        },
      },
      orderBy: { publishedAt: 'desc' },
      take: 300,
    });

    const groups = new Map<string, FeedLessonGroup>();
    for (const l of lessons) {
      const c = l.unit.course;
      const key = `course:${c.id}`;
      const closedAt = closed.get(key);
      if (closedAt && l.publishedAt! <= closedAt) continue;
      let g = groups.get(c.id);
      if (!g) {
        g = {
          key,
          course: { id: c.id, title: c.title, teacherName: c.teacher.name },
          isNewSubject: !!c.publishedAt && c.publishedAt >= since,
          owned: owned.includes(c.id),
          lessons: [],
          total: 0,
          latestAt: l.publishedAt!.toISOString(),
        };
        groups.set(c.id, g);
      }
      g.total += 1;
      if (g.lessons.length < LESSONS_PER_CARD) {
        g.lessons.push({ id: l.id, title: l.title, number: `${l.unit.position}.${l.position}` });
      }
    }
    // Subjects the student owns first, then the newest.
    return [...groups.values()]
      .sort((a, b) => Number(b.owned) - Number(a.owned) || b.latestAt.localeCompare(a.latestAt))
      .slice(0, MAX_GROUPS);
  }

  private async ownedCourseIds(studentId: string): Promise<string[]> {
    const rows = await this.prisma.enrollment.findMany({
      where: { studentId, ...activeEnrollment() },
      select: { courseId: true, unit: { select: { courseId: true } } },
    });
    return [...new Set(rows.map((r) => r.courseId ?? r.unit?.courseId).filter((v): v is string => !!v))];
  }
}

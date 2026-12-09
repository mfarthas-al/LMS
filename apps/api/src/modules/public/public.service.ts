import { Injectable } from '@nestjs/common';
import type { HomeCourse, HomeData, HomeTeacher, Level, Medium, Stream } from '@lms/shared';
import { PrismaService } from '../../database/prisma.service';

const CACHE_MS = 60_000;
const MAX_COURSES = 200;

const activeEnrollment = () => ({ OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] });

/**
 * Public, signed-out data for the home page. Only published courses and public facts
 * (titles, teacher names, counts, prices) — never video IDs, emails or payment details.
 * Cached briefly in memory: the page is hit by every visitor and the numbers need not be live.
 */
@Injectable()
export class PublicService {
  private cache?: { at: number; data: HomeData };

  constructor(private readonly prisma: PrismaService) {}

  async home(): Promise<HomeData> {
    if (this.cache && Date.now() - this.cache.at < CACHE_MS) return this.cache.data;
    const data = await this.build();
    this.cache = { at: Date.now(), data };
    return data;
  }

  private async build(): Promise<HomeData> {
    const rows = await this.prisma.course.findMany({
      where: { isPublished: true, teacher: { isActive: true } },
      select: {
        id: true,
        title: true,
        subject: true,
        grade: true,
        medium: true,
        level: true,
        stream: true,
        priceCents: true,
        teacher: { select: { id: true, name: true } },
        units: { select: { priceCents: true, _count: { select: { lessons: true } } } },
      },
    });
    const courseIds = rows.map((r) => r.id);

    // Students with active access to a published course or one of its units.
    const access = await this.prisma.enrollment.findMany({
      where: {
        ...activeEnrollment(),
        OR: [{ courseId: { in: courseIds } }, { unit: { courseId: { in: courseIds } } }],
      },
      select: { studentId: true, courseId: true, unit: { select: { courseId: true } } },
    });

    const teacherOf = new Map(rows.map((r) => [r.id, r.teacher.id]));
    const allStudents = new Set<string>();
    const studentsByTeacher = new Map<string, Set<string>>();
    const studentsByCourse = new Map<string, Set<string>>();
    for (const e of access) {
      const courseId = e.courseId ?? e.unit?.courseId;
      const teacherId = courseId ? teacherOf.get(courseId) : undefined;
      if (!courseId || !teacherId) continue;
      if (!studentsByCourse.has(courseId)) studentsByCourse.set(courseId, new Set());
      studentsByCourse.get(courseId)!.add(e.studentId);
      allStudents.add(e.studentId);
      if (!studentsByTeacher.has(teacherId)) studentsByTeacher.set(teacherId, new Set());
      studentsByTeacher.get(teacherId)!.add(e.studentId);
    }

    const courses: HomeCourse[] = rows
      .map((r) => ({
        id: r.id,
        title: r.title,
        subject: r.subject,
        grade: r.grade,
        medium: r.medium as Medium | null,
        level: r.level as Level | null,
        stream: r.stream as Stream | null,
        priceCents: r.priceCents,
        fromUnitPriceCents: minPaid(r.units.map((u) => u.priceCents)),
        teacher: r.teacher,
        lessonCount: r.units.reduce((n, u) => n + u._count.lessons, 0),
        enrolledCount: studentsByCourse.get(r.id)?.size ?? 0,
      }))
      .sort((a, b) => b.enrolledCount - a.enrolledCount || a.title.localeCompare(b.title));

    const byTeacher = new Map<string, HomeTeacher>();
    for (const c of courses) {
      const t = byTeacher.get(c.teacher.id) ?? {
        id: c.teacher.id,
        name: c.teacher.name,
        subjects: [],
        courseCount: 0,
        studentCount: studentsByTeacher.get(c.teacher.id)?.size ?? 0,
      };
      t.courseCount += 1;
      if (c.subject && !t.subjects.includes(c.subject)) t.subjects.push(c.subject);
      byTeacher.set(t.id, t);
    }
    const teachers = [...byTeacher.values()].sort(
      (a, b) => b.studentCount - a.studentCount || b.courseCount - a.courseCount || a.name.localeCompare(b.name),
    );

    return {
      stats: { courses: courses.length, students: allStudents.size, teachers: teachers.length },
      courses: courses.slice(0, MAX_COURSES),
      teachers,
      generatedAt: new Date().toISOString(),
    };
  }
}

/** Cheapest paid unit, or null when every unit is free. */
function minPaid(prices: number[]): number | null {
  const paid = prices.filter((p) => p > 0);
  return paid.length ? Math.min(...paid) : null;
}

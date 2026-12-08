import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { Paginated, TeacherOverview, TeacherStudent, TeacherStudentsQuery } from '@lms/shared';
import type { RequestUser } from '../../common/types/request-user';
import { PrismaService } from '../../database/prisma.service';

const activeEnrollment = (): Prisma.EnrollmentWhereInput => ({
  OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
});

/** Active enrollments in this teacher's content (a whole course, or one of its units). */
function teacherEnrollments(teacherId: string, courseId?: string): Prisma.EnrollmentWhereInput {
  const own: Prisma.EnrollmentWhereInput = {
    OR: [{ course: { teacherId } }, { unit: { course: { teacherId } } }],
  };
  const course: Prisma.EnrollmentWhereInput | null = courseId
    ? { OR: [{ courseId }, { unit: { courseId } }] }
    : null;
  return { AND: [activeEnrollment(), own, ...(course ? [course] : [])] };
}

/**
 * The teacher's view of who is studying their content. Students only, no payment details.
 * Free and paid enrollments both count.
 */
@Injectable()
export class TeacherService {
  constructor(private readonly prisma: PrismaService) {}

  async students(teacher: RequestUser, query: TeacherStudentsQuery): Promise<Paginated<TeacherStudent>> {
    const enrollmentWhere = teacherEnrollments(teacher.id, query.courseId);
    const where: Prisma.UserWhereInput = {
      enrollments: { some: enrollmentWhere },
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { email: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        orderBy: { name: 'asc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        select: {
          id: true,
          name: true,
          email: true,
          enrollments: {
            // Show every course of this teacher the student is in, even when filtering by one course.
            where: teacherEnrollments(teacher.id),
            orderBy: { createdAt: 'asc' },
            select: {
              createdAt: true,
              course: { select: { id: true, title: true } },
              unit: { select: { course: { select: { id: true, title: true } } } },
            },
          },
        },
      }),
    ]);

    const items = rows.map((s): TeacherStudent => {
      const byCourse = new Map<string, { id: string; title: string; enrolledAt: string }>();
      for (const e of s.enrollments) {
        const c = e.course ?? e.unit?.course;
        if (c && !byCourse.has(c.id)) byCourse.set(c.id, { id: c.id, title: c.title, enrolledAt: e.createdAt.toISOString() });
      }
      const courses = [...byCourse.values()];
      return {
        id: s.id,
        name: s.name,
        email: s.email,
        courses,
        firstEnrolledAt: courses[0]?.enrolledAt ?? new Date(0).toISOString(),
      };
    });
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  async overview(teacher: RequestUser): Promise<TeacherOverview> {
    const where = teacherEnrollments(teacher.id);
    const [students, enrollments] = await this.prisma.$transaction([
      this.prisma.user.count({ where: { enrollments: { some: where } } }),
      this.prisma.enrollment.count({ where }),
    ]);
    return { students, enrollments };
  }
}

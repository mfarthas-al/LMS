import type { Prisma } from '@prisma/client';
import { effectiveShare, teacherCut } from '@lms/shared';

type Db = Pick<Prisma.TransactionClient, 'course'>;

/**
 * Who earns from a payment and how much, fixed at approval time: the subject's teacher, at the
 * subject's own share if set, else the teacher's, else the platform default. Stored on the payment
 * so later changes to shares or teachers never rewrite past figures.
 */
export async function shareSnapshot(db: Db, courseId: string, amountCents: number) {
  const course = await db.course.findUniqueOrThrow({
    where: { id: courseId },
    select: { teacherId: true, teacherSharePercent: true, teacher: { select: { sharePercent: true } } },
  });
  const percent = effectiveShare(course.teacher.sharePercent, course.teacherSharePercent);
  return {
    teacherId: course.teacherId,
    teacherSharePercent: percent,
    teacherShareCents: teacherCut(amountCents, percent),
  };
}

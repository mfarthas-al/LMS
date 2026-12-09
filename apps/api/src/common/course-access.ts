import type { Prisma, PrismaClient } from '@prisma/client';

export const activeEnrollment = () => ({ OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] });

type Db = PrismaClient | Prisma.TransactionClient;

/**
 * Distinct students per course with active access: bought the whole course or at least one unit.
 * (Unit enrollments keep courseId empty and point at the unit instead.)
 */
export async function studentCountsByCourse(db: Db, courseIds: string[]): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (courseIds.length === 0) return counts;
  const rows = await db.enrollment.findMany({
    where: {
      ...activeEnrollment(),
      OR: [{ courseId: { in: courseIds } }, { unit: { courseId: { in: courseIds } } }],
    },
    select: { studentId: true, courseId: true, unit: { select: { courseId: true } } },
  });
  const sets = new Map<string, Set<string>>();
  for (const r of rows) {
    const courseId = r.courseId ?? r.unit?.courseId;
    if (!courseId) continue;
    if (!sets.has(courseId)) sets.set(courseId, new Set());
    sets.get(courseId)!.add(r.studentId);
  }
  for (const [id, s] of sets) counts.set(id, s.size);
  return counts;
}

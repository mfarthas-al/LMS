import type { Prisma } from '@prisma/client';

/**
 * Subjects meant for a student: same level (grade 1-9, O/L or A/L), for A/L the same stream or no
 * stream (common subjects like General English), and the student's medium. The English language
 * subject is for every medium. Null when the student hasn't given a level yet.
 */
export function subjectsForStudent(student: {
  level: string | null;
  stream: string | null;
  medium: string | null;
}): Prisma.CourseWhereInput | null {
  if (!student.level) return null;
  const and: Prisma.CourseWhereInput[] = [{ level: student.level }];
  if (student.level === 'AL' && student.stream) and.push({ OR: [{ stream: null }, { stream: student.stream }] });
  if (student.medium) {
    and.push({ OR: [{ medium: student.medium }, { subject: { startsWith: 'English', mode: 'insensitive' } }] });
  }
  return { AND: and };
}

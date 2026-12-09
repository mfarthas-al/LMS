import { registerSchema } from '@lms/shared';
import type { PrismaService } from '../../database/prisma.service';
import { PublicService } from './public.service';

const course = (id: string, teacher: { id: string; name: string }, extra: Record<string, unknown> = {}) => ({
  id,
  title: `Course ${id}`,
  subject: 'ICT',
  grade: null,
  medium: 'ENGLISH',
  level: 'AL',
  stream: 'TECHNOLOGY',
  priceCents: 0,
  teacher,
  units: [{ _count: { lessons: 2 } }, { _count: { lessons: 3 } }],
  _count: { enrollments: 0 },
  ...extra,
});

describe('PublicService.home', () => {
  const nimal = { id: 't1', name: 'Nimal Perera' };
  const kasun = { id: 't2', name: 'Kasun Silva' };

  function setup() {
    const prisma = {
      course: {
        findMany: jest.fn().mockResolvedValue([
          course('c1', nimal, { _count: { enrollments: 1 } }),
          course('c2', kasun, { subject: 'Biology', stream: 'BIO_SCIENCE', _count: { enrollments: 3 } }),
        ]),
      },
      enrollment: {
        findMany: jest.fn().mockResolvedValue([
          { studentId: 's1', courseId: 'c1', unit: null },
          { studentId: 's1', courseId: 'c2', unit: null },
          { studentId: 's2', courseId: 'c2', unit: null },
          { studentId: 's3', courseId: null, unit: { courseId: 'c2' } },
        ]),
      },
    };
    return { service: new PublicService(prisma as unknown as PrismaService), prisma };
  }

  it('counts distinct students and teachers and sorts by popularity', async () => {
    const { service } = setup();
    const data = await service.home();
    expect(data.stats).toEqual({ courses: 2, students: 3, teachers: 2 });
    expect(data.courses.map((c) => c.id)).toEqual(['c2', 'c1']);
    expect(data.courses[0]).toMatchObject({ lessonCount: 5, level: 'AL', stream: 'BIO_SCIENCE' });
    expect(data.teachers[0]).toMatchObject({ id: 't2', studentCount: 3, courseCount: 1, subjects: ['Biology'] });
    expect(data.teachers[1]).toMatchObject({ id: 't1', studentCount: 1 });
  });

  it('never exposes video IDs or emails', async () => {
    const { service, prisma } = setup();
    await service.home();
    const select = JSON.stringify(prisma.course.findMany.mock.calls[0][0].select);
    expect(select).not.toMatch(/youtube|email|phone/i);
  });

  it('serves repeat calls from the short cache', async () => {
    const { service, prisma } = setup();
    await service.home();
    await service.home();
    expect(prisma.course.findMany).toHaveBeenCalledTimes(1);
  });
});

describe('registerSchema level and stream', () => {
  const base = { name: 'Ayesha', email: 'a@example.com', password: 'secret123', role: 'STUDENT' as const };

  it('accepts an O/L student without a stream', () => {
    expect(registerSchema.safeParse({ ...base, level: 'OL' }).success).toBe(true);
  });

  it('requires a stream for A/L students', () => {
    const r = registerSchema.safeParse({ ...base, level: 'AL' });
    expect(r.success).toBe(false);
    expect(registerSchema.safeParse({ ...base, level: 'AL', stream: 'COMMERCE' }).success).toBe(true);
  });

  it('rejects a stream for O/L students and teachers', () => {
    expect(registerSchema.safeParse({ ...base, level: 'OL', stream: 'ARTS' }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, role: 'TEACHER', stream: 'ARTS' }).success).toBe(false);
  });

  it('still accepts sign-up without a level (mobile app)', () => {
    expect(registerSchema.safeParse(base).success).toBe(true);
  });
});

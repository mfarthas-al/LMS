import { lessonCreateSchema, unitSchema } from '@lms/shared';
import type { RequestUser } from '../../common/types/request-user';
import type { PrismaService } from '../../database/prisma.service';
import type { AuditService } from '../audit/audit.service';
import { CoursesService } from './courses.service';
import type { YouTubeService } from './youtube.service';

describe('unit and lesson titles', () => {
  const unitOk = (title: string) => unitSchema.safeParse({ title, priceCents: 0 }).success;
  const lessonOk = (title: string) => lessonCreateSchema.safeParse({ title }).success;

  it('refuses titles that start with a typed number', () => {
    for (const t of ['Unit 1 — Algebra', 'unit2: Sets', 'Unit #3 Graphs', 'Chapter 4 - Waves', '2. Graphs', '1) Intro']) {
      expect(unitOk(t)).toBe(false);
    }
    for (const t of ['Lesson 3: Limits', 'Lesson 12', 'Module 1 intro']) expect(lessonOk(t)).toBe(false);
  });

  it('allows ordinary titles, even with numbers in them', () => {
    for (const t of ['Data Representation', 'Unit circle', '1st law of motion', '2D shapes', '2.5 Kinematics', 'Part B']) {
      expect(unitOk(t)).toBe(true);
      expect(lessonOk(t)).toBe(true);
    }
  });
});

describe('CoursesService — numbers stay 1, 2, 3 after a delete', () => {
  it('closes the gap when a unit is deleted', async () => {
    const teacher: RequestUser = { id: 't1', role: 'TEACHER', mustChangePassword: false, sessionId: 's' };
    const course = { id: 'c1', title: 'ICT', teacherId: 't1' };
    const updates: { id: string; position: number }[] = [];
    const prisma = {
      unit: {
        findUnique: jest.fn(async () => ({ id: 'u2', title: 'Old', priceCents: 0, courseId: 'c1', course })),
        delete: jest.fn(async () => ({})),
        // Left after deleting unit 2 of 4:
        findMany: jest.fn(async () => [
          { id: 'u1', position: 1 },
          { id: 'u3', position: 3 },
          { id: 'u4', position: 4 },
        ]),
        update: jest.fn(({ where, data }: { where: { id: string }; data: { position: number } }) => {
          updates.push({ id: where.id, position: data.position });
          return {};
        }),
      },
      enrollment: { count: jest.fn(async () => 0) },
      payment: { count: jest.fn(async () => 0) },
      course: {
        findUniqueOrThrow: jest.fn(async () => ({ discountPercent: 0, units: [] })),
        update: jest.fn(async () => course),
      },
      $transaction: jest.fn(async (ops: unknown[]) => ops),
    };
    const audit = { log: jest.fn() } as unknown as AuditService;
    const service = new CoursesService(prisma as unknown as PrismaService, audit, {} as YouTubeService);
    jest.spyOn(service, 'get').mockResolvedValue({} as never);

    await service.removeUnit(teacher, 'u2');
    expect(updates).toEqual([
      { id: 'u3', position: 2 },
      { id: 'u4', position: 3 },
    ]);
  });
});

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

describe('unit number field', () => {
  const parse = (number: unknown) => unitSchema.safeParse({ title: 'Algebra', priceCents: 0, number });
  it('takes whole numbers from 1, including typed "08"', () => {
    expect(parse('08').success && parse('08').data?.number).toBe(8);
    expect(parse(5).success).toBe(true);
    expect(parse(undefined).success).toBe(true);
  });
  it('refuses 0, fractions and words', () => {
    for (const n of [0, -1, 2.5, 'eight']) expect(parse(n).success).toBe(false);
  });
});

describe('CoursesService — typed unit numbers', () => {
  const teacher: RequestUser = { id: 't1', role: 'TEACHER', mustChangePassword: false, sessionId: 's' };
  const course = { id: 'c1', title: 'ICT', teacherId: 't1' };

  function setup(existing: { id: string; title: string; position: number }[]) {
    const updates: { id: string; position: number }[] = [];
    const created: { position: number }[] = [];
    const prisma = {
      unit: {
        findUnique: jest.fn(async ({ where }: { where: { id: string } }) => {
          const u = existing.find((e) => e.id === where.id);
          return u ? { ...u, priceCents: 0, courseId: 'c1', course } : null;
        }),
        findFirst: jest.fn(async ({ where }: { where: { position: number; id?: { not: string } } }) =>
          existing.find((e) => e.position === where.position && e.id !== where.id?.not) ?? null,
        ),
        findMany: jest.fn(async () => existing),
        aggregate: jest.fn(async () => ({ _max: { position: Math.max(0, ...existing.map((e) => e.position)) } })),
        create: jest.fn(async ({ data }: { data: { position: number; title: string } }) => {
          created.push({ position: data.position });
          return { id: 'new', ...data, priceCents: 0, hasHandout: false };
        }),
        delete: jest.fn(async () => ({})),
        update: jest.fn(({ where, data }: { where: { id: string }; data: { position?: number } }) => {
          if (data.position !== undefined) updates.push({ id: where.id, position: data.position });
          return {};
        }),
      },
      enrollment: { count: jest.fn(async () => 0) },
      payment: { count: jest.fn(async () => 0) },
      course: {
        findUnique: jest.fn(async () => course),
        findUniqueOrThrow: jest.fn(async () => ({ discountPercent: 0, units: [] })),
        update: jest.fn(async () => course),
      },
      $transaction: jest.fn(async (ops: unknown[]) => ops),
    };
    const audit = { log: jest.fn() } as unknown as AuditService;
    const service = new CoursesService(prisma as unknown as PrismaService, audit, {} as YouTubeService);
    jest.spyOn(service, 'get').mockResolvedValue({} as never);
    jest.spyOn(service as never, 'ownCourse').mockResolvedValue(course as never);
    return { service, updates, created };
  }

  it('keeps the other numbers when a unit is deleted', async () => {
    const { service, updates } = setup([
      { id: 'u5', title: 'Sets', position: 5 },
      { id: 'u8', title: 'Algebra', position: 8 },
    ]);
    await service.removeUnit(teacher, 'u5');
    expect(updates).toEqual([]);
  });

  it('saves the typed number, so Unit 5 added after Unit 8 still comes first', async () => {
    const { service, created } = setup([{ id: 'u8', title: 'Algebra', position: 8 }]);
    await service.addUnit(teacher, 'c1', { title: 'Sets', number: 5, priceCents: 0 });
    expect(created).toEqual([{ position: 5 }]);
  });

  it('takes the next number when none is given', async () => {
    const { service, created } = setup([{ id: 'u8', title: 'Algebra', position: 8 }]);
    await service.addUnit(teacher, 'c1', { title: 'Sets', priceCents: 0 });
    expect(created).toEqual([{ position: 9 }]);
  });

  it('refuses a number that is already used', async () => {
    const { service } = setup([{ id: 'u8', title: 'Algebra', position: 8 }]);
    await expect(service.addUnit(teacher, 'c1', { title: 'Sets', number: 8, priceCents: 0 })).rejects.toMatchObject({
      response: { code: 'UNIT_NUMBER_TAKEN' },
    });
  });

  it('lets a unit keep its own number on edit, and changes it when free', async () => {
    const { service, updates } = setup([
      { id: 'u5', title: 'Sets', position: 5 },
      { id: 'u8', title: 'Algebra', position: 8 },
    ]);
    await service.updateUnit(teacher, 'u8', { number: 8 });
    await expect(service.updateUnit(teacher, 'u8', { number: 5 })).rejects.toMatchObject({ response: { code: 'UNIT_NUMBER_TAKEN' } });
    await service.updateUnit(teacher, 'u8', { number: 3 });
    expect(updates).toEqual([{ id: 'u8', position: 3 }]);
  });

  it('old reorder calls reuse the same numbers', async () => {
    const { service, updates } = setup([
      { id: 'u5', title: 'Sets', position: 5 },
      { id: 'u8', title: 'Algebra', position: 8 },
    ]);
    await service.reorderUnits(teacher, 'c1', ['u8', 'u5']);
    expect(updates).toEqual([
      { id: 'u8', position: 5 },
      { id: 'u5', position: 8 },
    ]);
  });
});

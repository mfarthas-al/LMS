import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { subjectName, type Role } from '@lms/shared';
import type { RequestUser } from '../../common/types/request-user';
import type { PrismaService } from '../../database/prisma.service';
import type { AuditEntry, AuditService } from '../audit/audit.service';
import { CoursesService } from './courses.service';
import type { YouTubeService } from './youtube.service';

const actor = (id: string, role: Role): RequestUser => ({ id, role, mustChangePassword: false, sessionId: 's' });
const teacher = actor('teacher-1', 'TEACHER');
const otherTeacher = actor('teacher-2', 'TEACHER');
const admin = actor('admin-1', 'ADMIN');

const COURSE = { id: 'c1', title: 'Combined Maths', teacherId: 'teacher-1' };
const SUBJECT = { subject: 'ICT', level: 'OL', grade: '2027', medium: 'SINHALA' } as const;
const UNIT = { id: 'u1', title: 'Unit 1', priceCents: 100000, courseId: 'c1', course: COURSE };

/** Just enough Prisma for the paths under test. */
function setup() {
  const logs: AuditEntry[] = [];
  const prisma = {
    course: {
      findUnique: jest.fn(async () => COURSE),
      create: jest.fn(async ({ data }: { data: { teacherId: string; title: string } }) => ({ id: 'new', ...data })),
      update: jest.fn(async () => COURSE),
      // For the price sync: two units and a 10% "buy all" discount.
      findUniqueOrThrow: jest.fn(async () => ({ discountPercent: 10, units: [{ priceCents: 100000 }, { priceCents: 150000 }] })),
    },
    unit: {
      findUnique: jest.fn(async () => UNIT),
      update: jest.fn(async () => UNIT),
      aggregate: jest.fn(async () => ({ _max: { position: 1 } })),
      create: jest.fn(async ({ data }: { data: { title: string } }) => ({ id: 'u2', ...data })),
    },
    user: {
      findUnique: jest.fn(async ({ where }: { where: { id: string } }) =>
        where.id === 'student-1'
          ? { id: 'student-1', name: 'Ayesha', role: 'STUDENT', isActive: true }
          : { id: where.id, name: 'Nimal', role: 'TEACHER', isActive: true },
      ),
    },
  };
  const audit = { log: jest.fn(async (e: AuditEntry) => void logs.push(e)) } as unknown as AuditService;
  const service = new CoursesService(prisma as unknown as PrismaService, audit, {} as YouTubeService);
  // The returned course tree isn't under test here.
  jest.spyOn(service, 'get').mockResolvedValue({} as never);
  return { service, prisma, logs };
}

describe('CoursesService — admin access and activity trail', () => {
  it('lets an admin edit a teacher’s course and records the admin as the actor', async () => {
    const { service, logs } = setup();
    await service.addUnit(admin, 'c1', { title: 'Unit 2', priceCents: 150000 });
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({
      action: 'unit.created',
      actorId: 'admin-1',
      metadata: { actorRole: 'ADMIN', courseId: 'c1', courseTitle: 'Combined Maths', teacherId: 'teacher-1', unitTitle: 'Unit 2' },
    });
  });

  it('records the teacher (without teacherId) when they edit their own course', async () => {
    const { service, logs } = setup();
    await service.updateUnit(teacher, 'u1', { title: 'Unit 1 — Algebra' });
    expect(logs[0]).toMatchObject({ action: 'unit.updated', actorId: 'teacher-1', metadata: { actorRole: 'TEACHER' } });
    expect(logs[0]!.metadata).not.toHaveProperty('teacherId');
  });

  it('hides another teacher’s course (404)', async () => {
    const { service } = setup();
    await expect(service.addUnit(otherTeacher, 'c1', { title: 'Nope', priceCents: 0 })).rejects.toBeInstanceOf(NotFoundException);
  });

  it('requires admins to choose the teacher when creating a course', async () => {
    const { service } = setup();
    await expect(service.create(admin, { ...SUBJECT, discountPercent: 0 })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('creates an admin’s course under the chosen teacher', async () => {
    const { service, prisma, logs } = setup();
    await service.create(admin, { ...SUBJECT, discountPercent: 0, teacherId: 'teacher-2' });
    expect(prisma.course.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ teacherId: 'teacher-2' }) }));
    expect(logs[0]).toMatchObject({ action: 'course.created', actorId: 'admin-1', metadata: { actorRole: 'ADMIN', teacherId: 'teacher-2' } });
  });

  it('rejects a student account as a course teacher', async () => {
    const { service } = setup();
    await expect(service.create(admin, { ...SUBJECT, discountPercent: 0, teacherId: 'student-1' })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('ignores teacherId from a teacher: they always own what they create', async () => {
    const { service, prisma } = setup();
    await service.create(teacher, { ...SUBJECT, discountPercent: 0, teacherId: 'teacher-2' });
    expect(prisma.course.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ teacherId: 'teacher-1' }) }));
  });

  it('only lets admins move a course to another teacher', async () => {
    const { service } = setup();
    await expect(service.update(teacher, 'c1', { teacherId: 'teacher-2' })).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('records a teacher change with both names', async () => {
    const { service, logs } = setup();
    await service.update(admin, 'c1', { teacherId: 'teacher-2' });
    expect(logs[0]).toMatchObject({ action: 'course.teacher_changed', metadata: { fromTeacherName: 'Nimal', teacherName: 'Nimal' } });
  });
});

describe('CoursesService — unit prices', () => {
  it('re-prices the course (all units minus the discount) when a unit is added', async () => {
    const { service, prisma } = setup();
    await service.addUnit(teacher, 'c1', { title: 'Unit 2', priceCents: 150000 });
    expect(prisma.unit.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ priceCents: 150000 }) }));
    // (1,000 + 1,500) × 90% = Rs. 2,250
    expect(prisma.course.update).toHaveBeenCalledWith({ where: { id: 'c1' }, data: { priceCents: 225000 } });
  });

  it('records old and new price when a unit price changes', async () => {
    const { service, prisma, logs } = setup();
    await service.updateUnit(teacher, 'u1', { priceCents: 120000 });
    expect(prisma.course.update).toHaveBeenCalledWith(expect.objectContaining({ data: { priceCents: 225000 } }));
    expect(logs[0]!.metadata).toMatchObject({ fromPriceCents: 100000, priceCents: 120000 });
  });

  it('does not re-price when only the unit title changes', async () => {
    const { service, prisma } = setup();
    await service.updateUnit(teacher, 'u1', { title: 'Unit 1 — Algebra' });
    expect(prisma.course.findUniqueOrThrow).not.toHaveBeenCalled();
  });
});

describe('CoursesService — subject name', () => {
  it('builds the name from subject, level, exam year and medium', async () => {
    const { service, prisma } = setup();
    await service.create(teacher, { ...SUBJECT, discountPercent: 0 });
    expect(prisma.course.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ title: 'ICT · O/L 2027 · Sinhala' }) }),
    );
  });

  it('does not repeat a level typed into the exam year', () => {
    expect(subjectName({ subject: 'Physics', level: 'AL', grade: 'A/L 2027', medium: 'ENGLISH' })).toBe('Physics · A/L 2027 · English');
  });
});

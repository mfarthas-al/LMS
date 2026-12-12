import type { RequestUser } from '../../common/types/request-user';
import type { PrismaService } from '../../database/prisma.service';
import type { AuditService } from '../audit/audit.service';
import { HandoutsService } from './handouts.service';

const student: RequestUser = { id: 's1', role: 'STUDENT', mustChangePassword: false, sessionId: 'x' };
const unit = { id: 'u1', title: 'Algebra', hasHandout: true, priceCents: 150000, courseId: 'c1', course: { title: 'Maths', teacherId: 't1' } };

function setup(opts: { unit?: object; enrolled?: boolean; address?: boolean; existing?: object | null; row?: object }) {
  const prisma = {
    unit: { findFirst: jest.fn(async () => (opts.unit === undefined ? unit : opts.unit)) },
    enrollment: { count: jest.fn(async () => (opts.enrolled ? 1 : 0)) },
    handoutRequest: {
      findUnique: jest.fn(async () => (opts.row !== undefined ? opts.row : (opts.existing ?? null))),
      create: jest.fn(async ({ data }: { data: object }) => ({ ...data, status: 'REQUESTED', requestedAt: new Date(), postedAt: null })),
      update: jest.fn(),
    },
    user: {
      findUniqueOrThrow: jest.fn(async () => ({
        name: 'Ayesha',
        addressLine1: opts.address ? '12 Temple Road' : null,
        addressLine2: null,
        city: opts.address ? 'Jaffna' : null,
        district: opts.address ? 'Jaffna' : null,
        postalCode: null,
      })),
    },
  };
  const audit = { log: jest.fn() } as unknown as AuditService;
  return { service: new HandoutsService(prisma as unknown as PrismaService, audit), prisma };
}

describe('HandoutsService', () => {
  it('asks the student to add an address first', async () => {
    const { service } = setup({ enrolled: true, address: false });
    await expect(service.request(student, 'u1')).rejects.toMatchObject({ response: { code: 'ADDRESS_REQUIRED' } });
  });

  it('only for students who own the unit', async () => {
    const { service } = setup({ enrolled: false, address: true });
    await expect(service.request(student, 'u1')).rejects.toMatchObject({ response: { code: 'NOT_ENROLLED' } });
  });

  it('only for units that have a handout', async () => {
    const { service } = setup({ unit: { ...unit, hasHandout: false }, enrolled: true, address: true });
    await expect(service.request(student, 'u1')).rejects.toMatchObject({ response: { code: 'NO_HANDOUT' } });
  });

  it('copies the address onto the request', async () => {
    const { service, prisma } = setup({ enrolled: true, address: true });
    const res = await service.request(student, 'u1');
    expect(res.status).toBe('REQUESTED');
    expect(prisma.handoutRequest.create).toHaveBeenCalledWith({
      data: { studentId: 's1', unitId: 'u1', address: 'Ayesha\n12 Temple Road\nJaffna\nJaffna District' },
    });
  });

  it("a teacher can't mark another teacher's handout as posted", async () => {
    const row = {
      id: 'h1',
      status: 'REQUESTED',
      student: { id: 's1', name: 'Ayesha' },
      unit: { id: 'u1', title: 'Algebra', position: 1, course: { id: 'c1', title: 'Maths', teacherId: 't1' } },
    };
    const { service, prisma } = setup({ row });
    const other: RequestUser = { id: 't2', role: 'TEACHER', mustChangePassword: false, sessionId: 'x' };
    await expect(service.markPosted(other, 'h1')).rejects.toMatchObject({ response: { code: 'HANDOUT_NOT_FOUND' } });
    expect(prisma.handoutRequest.update).not.toHaveBeenCalled();
  });
});

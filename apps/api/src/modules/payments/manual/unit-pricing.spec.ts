import { BadRequestException, ConflictException } from '@nestjs/common';
import { bundlePriceCents, type SlipUploadInput } from '@lms/shared';
import type { RequestUser } from '../../../common/types/request-user';
import type { PrismaService } from '../../../database/prisma.service';
import type { AuditService } from '../../audit/audit.service';
import type { EnrollmentsService } from '../../enrollments/enrollments.service';
import type { StorageService } from '../../storage/storage.service';
import { ManualPaymentService } from './manual-payment.service';

const student: RequestUser = { id: 'st1', role: 'STUDENT', mustChangePassword: false, sessionId: 's' };
const COURSE = {
  id: 'c1',
  discountPercent: 10,
  units: [
    { id: 'u1', title: 'Unit 1', priceCents: 100000 },
    { id: 'u2', title: 'Unit 2', priceCents: 150000 },
    { id: 'u3', title: 'Unit 3', priceCents: 0 },
  ],
};
const slip = (extra: Partial<SlipUploadInput> = {}): SlipUploadInput => ({
  courseId: 'c1',
  reference: 'REF1',
  amount: 100000,
  paidAt: '2026-12-01',
  ...extra,
});

function setup({ owned = [] as string[], pending = [] as { unitId: string | null }[], wholeCourse = false } = {}) {
  const prisma = {
    course: { findFirst: jest.fn(async () => COURSE) },
    payment: { findMany: jest.fn(async () => pending) },
  };
  const enrollments = {
    isEnrolled: jest.fn(async () => wholeCourse),
    assertCanBuy: (enrolled: boolean) => {
      if (enrolled) throw new ConflictException({ code: 'ALREADY_ENROLLED' });
    },
    ownedUnitIds: jest.fn(async () => new Set(owned)),
  };
  const service = new ManualPaymentService(
    prisma as unknown as PrismaService,
    {} as StorageService,
    enrollments as unknown as EnrollmentsService,
    {} as AuditService,
  );
  const priceFor = (input: SlipUploadInput) =>
    (service as unknown as { priceFor: (a: RequestUser, i: SlipUploadInput) => Promise<{ amountCents: number; unit: { id: string } | null }> }).priceFor(student, input);
  return { priceFor };
}

describe('bundlePriceCents', () => {
  it('takes the discount off the total and rounds to whole rupees', () => {
    expect(bundlePriceCents([100000, 150000], 10)).toBe(225000);
    expect(bundlePriceCents([99950], 15)).toBe(85000); // 849.58 → Rs. 850
    expect(bundlePriceCents([], 10)).toBe(0);
  });

  it('caps the discount at 90%', () => {
    expect(bundlePriceCents([100000], 100)).toBe(10000);
  });
});

describe('ManualPaymentService — what a slip pays for', () => {
  it('charges one unit its own price', async () => {
    const { priceFor } = setup();
    await expect(priceFor(slip({ unitId: 'u2' }))).resolves.toMatchObject({ amountCents: 150000, unit: { id: 'u2' } });
  });

  it('charges "buy all" for the paid units with the discount', async () => {
    const { priceFor } = setup();
    await expect(priceFor(slip())).resolves.toMatchObject({ amountCents: 225000, unit: null });
  });

  it('only charges "buy all" for the units the student does not have yet', async () => {
    const { priceFor } = setup({ owned: ['u1'] });
    await expect(priceFor(slip())).resolves.toMatchObject({ amountCents: 135000 }); // 1,500 × 90%
  });

  it('refuses a free unit, an owned unit, or a unit already waiting for review', async () => {
    await expect(setup().priceFor(slip({ unitId: 'u3' }))).rejects.toBeInstanceOf(BadRequestException);
    await expect(setup({ owned: ['u1'] }).priceFor(slip({ unitId: 'u1' }))).rejects.toBeInstanceOf(ConflictException);
    await expect(setup({ pending: [{ unitId: 'u1' }] }).priceFor(slip({ unitId: 'u1' }))).rejects.toBeInstanceOf(ConflictException);
  });

  it('lets a student buy another unit while a different unit is waiting', async () => {
    const { priceFor } = setup({ pending: [{ unitId: 'u1' }] });
    await expect(priceFor(slip({ unitId: 'u2' }))).resolves.toMatchObject({ amountCents: 150000 });
  });

  it('refuses "buy all" when every paid unit is owned, or a slip is pending, or the whole course is owned', async () => {
    await expect(setup({ owned: ['u1', 'u2'] }).priceFor(slip())).rejects.toBeInstanceOf(ConflictException);
    await expect(setup({ pending: [{ unitId: 'u1' }] }).priceFor(slip())).rejects.toBeInstanceOf(ConflictException);
    await expect(setup({ wholeCourse: true }).priceFor(slip({ unitId: 'u1' }))).rejects.toBeInstanceOf(ConflictException);
  });
});

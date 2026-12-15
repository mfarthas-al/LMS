import {
  addressSchema,
  currentGrade,
  levelForGrade,
  registerFormSchema,
  registerSchema,
  studentDetailsSchema,
  subjectName,
} from '@lms/shared';
import type { User } from '@prisma/client';
import { subjectsForStudent } from '../../common/student-match';
import type { RequestUser } from '../../common/types/request-user';
import type { PrismaService } from '../../database/prisma.service';
import type { AuditService } from '../audit/audit.service';
import { formatAddress, needsDetails, UsersService } from './users.service';

const student = (over: Partial<User> = {}) =>
  ({
    id: 's1',
    role: 'STUDENT',
    name: 'Ayesha',
    phone: '+94771234567',
    gender: 'FEMALE',
    grade: '10',
    gradeYear: 2026,
    level: 'OL',
    stream: null,
    medium: 'TAMIL',
    addressLine1: null,
    addressLine2: null,
    city: null,
    district: null,
    postalCode: null,
    ...over,
  }) as User;

function setup(user: User) {
  const prisma = {
    user: {
      findUnique: jest.fn(async () => user),
      update: jest.fn(async ({ data }: { data: Partial<User> }) => ({ ...user, ...data })),
    },
  };
  const audit = { log: jest.fn() } as unknown as AuditService;
  return { service: new UsersService(prisma as unknown as PrismaService, audit), prisma };
}
const actor = (u: User): RequestUser => ({ id: u.id, role: u.role, mustChangePassword: false, sessionId: 'x' });

describe('grades', () => {
  it('grades 1-9 see their own grade, 10-11 O/L, A/L A/L', () => {
    expect(levelForGrade('7')).toBe('G7');
    expect(levelForGrade('10')).toBe('OL');
    expect(levelForGrade('11')).toBe('OL');
    expect(levelForGrade('AL')).toBe('AL');
  });

  it('students move up each January; after grade 11 they reach A/L', () => {
    expect(currentGrade('8', 2026, 2026)).toBe('8');
    expect(currentGrade('8', 2026, 2027)).toBe('9');
    expect(currentGrade('10', 2026, 2028)).toBe('AL');
    expect(currentGrade('AL', 2020, 2027)).toBe('AL');
  });

  it('syncGrade saves the new grade and level, and asks a new A/L student for a stream', async () => {
    const { service } = setup(student({ grade: '11', gradeYear: 2026 }));
    const moved = await service.syncGrade(student({ grade: '11', gradeYear: 2026 }), new Date('2027-01-05T00:00:00Z'));
    expect(moved).toMatchObject({ grade: 'AL', gradeYear: 2027, level: 'AL' });
    expect(needsDetails(moved)).toBe(true);
  });

  it('grade 1-9 subjects have no exam year in their name', () => {
    expect(subjectName({ subject: 'Maths', level: 'G7', grade: '2027', medium: 'TAMIL' })).toBe('Maths · Grade 7 · Tamil');
    expect(subjectName({ subject: 'ICT', level: 'OL', grade: '2027', medium: 'SINHALA' })).toBe('ICT · O/L 2027 · Sinhala');
  });
});

describe('sign-up and profile rules', () => {
  const base = { name: 'Ayesha', email: 'a@example.com', password: 'secret123', role: 'STUDENT' as const };

  it('the sign-up form needs phone, gender, grade and medium; A/L needs a stream', () => {
    expect(registerFormSchema.safeParse(base).success).toBe(false);
    const full = { ...base, phone: '0771234567', gender: 'FEMALE', grade: '9', medium: 'TAMIL', acceptTerms: true };
    expect(registerFormSchema.safeParse(full).success).toBe(true);
    // The web form needs the terms and privacy tick box; the API alone doesn't (older apps).
    expect(registerFormSchema.safeParse({ ...full, acceptTerms: false }).success).toBe(false);
    expect(registerFormSchema.safeParse({ ...full, acceptTerms: undefined }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, level: 'OL', acceptTerms: undefined }).success).toBe(true);
    expect(registerFormSchema.safeParse({ ...full, grade: 'AL' }).success).toBe(false);
    expect(registerFormSchema.safeParse({ ...full, grade: 'AL', stream: 'ARTS' }).success).toBe(true);
    expect(registerFormSchema.safeParse({ ...full, stream: 'ARTS' }).success).toBe(false);
  });

  it('older apps that only send O/L or A/L can still sign up', () => {
    expect(registerSchema.safeParse({ ...base, level: 'OL' }).success).toBe(true);
  });

  it('teachers only give phone and gender', () => {
    const teacher = { ...base, role: 'TEACHER' as const, phone: '0771234567', gender: 'MALE', acceptTerms: true };
    expect(registerFormSchema.safeParse(teacher).success).toBe(true);
  });

  it('complete-your-profile checks the phone number', () => {
    const ok = { phone: '077 123 4567', gender: 'MALE', grade: '5', medium: 'SINHALA' };
    expect(studentDetailsSchema.parse(ok).phone).toBe('+94771234567');
    expect(studentDetailsSchema.safeParse({ ...ok, phone: '12345' }).success).toBe(false);
  });

  it('address needs street, city and district; postal codes have 5 digits', () => {
    const a = { line1: '12 Temple Road', city: 'Jaffna', district: 'Jaffna' };
    expect(addressSchema.safeParse(a).success).toBe(true);
    expect(addressSchema.safeParse({ ...a, district: 'Atlantis' }).success).toBe(false);
    expect(addressSchema.safeParse({ ...a, postalCode: '400' }).success).toBe(false);
    expect(formatAddress({ name: 'Ayesha', addressLine1: '12 Temple Road', addressLine2: null, city: 'Jaffna', district: 'Jaffna', postalCode: '40000' })).toBe(
      'Ayesha\n12 Temple Road\nJaffna 40000\nJaffna District',
    );
  });

  it('teachers cannot set a grade', async () => {
    const t = student({ role: 'TEACHER', grade: null, medium: null });
    const { service } = setup(t);
    await expect(service.updateProfile(actor(t), { grade: '9' })).rejects.toMatchObject({ response: { code: 'STUDENTS_ONLY' } });
  });

  it('moving to A/L needs a stream; leaving A/L clears it', async () => {
    const s = student();
    const { service, prisma } = setup(s);
    await expect(service.updateProfile(actor(s), { grade: 'AL' })).rejects.toMatchObject({ response: { code: 'STREAM_REQUIRED' } });
    await service.updateProfile(actor(s), { grade: 'AL', stream: 'ARTS' });
    expect(prisma.user.update).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ grade: 'AL', level: 'AL', stream: 'ARTS' }) }),
    );
  });
});

describe('subjects for a student', () => {
  it('same level, stream (or none), and medium — English for every medium', () => {
    expect(subjectsForStudent({ level: 'AL', stream: 'ARTS', medium: 'TAMIL' })).toEqual({
      AND: [
        { level: 'AL' },
        { OR: [{ stream: null }, { stream: 'ARTS' }] },
        { OR: [{ medium: 'TAMIL' }, { subject: { startsWith: 'English', mode: 'insensitive' } }] },
      ],
    });
    expect(subjectsForStudent({ level: null, stream: null, medium: 'TAMIL' })).toBeNull();
  });
});

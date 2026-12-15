import { ForbiddenException } from '@nestjs/common';
import { isPendingTeacher, type RegisterInput } from '@lms/shared';
import { AuthService } from './auth.service';

/** Teachers who sign up themselves must be approved by an admin before they can sign in. */
function setup(found?: Record<string, unknown>) {
  const created: Record<string, unknown>[] = [];
  const prisma = {
    user: {
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const u = { id: 'u1', createdById: null, mustChangePassword: false, ...data };
        created.push(u);
        return u;
      }),
    },
  };
  const sessions = { create: jest.fn(async () => ({ accessToken: 'a', refreshToken: 'r' })) };
  const users = { findByEmail: jest.fn(async () => found), syncGrade: jest.fn(async (u: unknown) => u) };
  const passwords = { hash: jest.fn(async () => 'hash'), verify: jest.fn(async () => true) };
  const redis = { get: jest.fn(async () => null), mget: jest.fn(async () => [null, null]), del: jest.fn(), multi: jest.fn() };
  const audit = { log: jest.fn(async () => undefined) };
  const service = new AuthService(prisma as never, users as never, passwords as never, sessions as never, audit as never, redis as never);
  return { service, created, sessions };
}

const base = { name: 'New Person', email: 'new@example.com', password: 'secret123' };
const meta = { ip: '127.0.0.1', userAgent: 'test' };

describe('teacher sign-up approval', () => {
  it('creates a self-registered teacher switched off, with no session', async () => {
    const { service, created, sessions } = setup();
    const { tokens } = await service.register({ ...base, role: 'TEACHER' } as RegisterInput, meta as never);
    expect(tokens).toBeNull();
    expect(sessions.create).not.toHaveBeenCalled();
    expect(created[0]).toMatchObject({ role: 'TEACHER', isActive: false, lastLoginAt: null });
  });

  it('still signs students straight in', async () => {
    const { service, created, sessions } = setup();
    const { tokens } = await service.register(
      { ...base, role: 'STUDENT', grade: 'G10', medium: 'ENGLISH' } as unknown as RegisterInput,
      meta as never,
    );
    expect(tokens).not.toBeNull();
    expect(sessions.create).toHaveBeenCalled();
    expect(created[0]).toMatchObject({ role: 'STUDENT', isActive: true });
  });

  it('tells a waiting teacher why they cannot sign in yet', async () => {
    const { service } = setup({ id: 't1', role: 'TEACHER', isActive: false, lastLoginAt: null, createdById: null, passwordHash: 'h' });
    await expect(service.login({ email: 'new@example.com', password: 'secret123' } as never, meta as never)).rejects.toMatchObject({
      response: { code: 'ACCOUNT_PENDING' },
    });
  });

  it('keeps the usual message for an account an admin turned off', async () => {
    const { service } = setup({ id: 't1', role: 'TEACHER', isActive: false, lastLoginAt: new Date(), createdById: null, passwordHash: 'h' });
    const err = await service.login({ email: 'x@example.com', password: 'secret123' } as never, meta as never).catch((e) => e);
    expect(err).toBeInstanceOf(ForbiddenException);
    expect(err.response.code).toBe('ACCOUNT_DISABLED');
  });

  it('only counts self-registered, never-approved teachers as waiting', () => {
    expect(isPendingTeacher({ role: 'TEACHER', isActive: false, lastLoginAt: null, createdBy: null })).toBe(true);
    expect(isPendingTeacher({ role: 'TEACHER', isActive: false, lastLoginAt: null, createdBy: { id: 'a' } })).toBe(false);
    expect(isPendingTeacher({ role: 'STUDENT', isActive: false, lastLoginAt: null, createdBy: null })).toBe(false);
    expect(isPendingTeacher({ role: 'TEACHER', isActive: true, lastLoginAt: null, createdBy: null })).toBe(false);
  });
});

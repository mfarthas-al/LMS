import {
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { User } from '@prisma/client';
import { isPendingTeacher, levelForGrade, sriLankaYear, type ChangePasswordInput, type LoginInput, type RegisterInput, type SessionInfo } from '@lms/shared';
import type Redis from 'ioredis';
import { isUniqueViolation } from '../../common/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { REDIS } from '../../database/redis.module';
import { AuditService } from '../audit/audit.service';
import { UsersService } from '../users/users.service';
import { PasswordService } from './password.service';
import { SessionService, type ClientMeta, type IssuedTokens } from './session.service';

/**
 * Wrong passwords allowed per account from one IP address before that address is locked out of the
 * account for LOGIN_LOCKOUT_SECONDS. Keyed on email + IP, so a stranger can't lock a student out of
 * their own account from elsewhere.
 */
const MAX_LOGIN_FAILURES = 5;
/** Backstop across all addresses, against guessing one account from many IPs. */
const MAX_ACCOUNT_FAILURES = 50;
const LOGIN_LOCKOUT_SECONDS = 15 * 60;

/**
 * Email + password authentication.
 * - Self sign-up is limited to STUDENT and TEACHER (registerSchema); admins are created in AdminModule,
 *   the super admin only by the seed script.
 * - Self-registered students are active immediately. Self-registered teachers start switched off and
 *   get no session until an admin approves them (switches the account on); there is no phone check.
 * - Students give their grade (1-11 or A/L), stream (A/L) and medium; it moves up each January.
 * - Forgotten passwords are reset by an admin (AdminService.resetPassword issues a temporary password).
 */
@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionService,
    private readonly audit: AuditService,
    @Inject(REDIS) private readonly redis: Redis,
  ) {}

  async register(
    input: RegisterInput,
    meta: ClientMeta,
  ): Promise<{ user: User; tokens: IssuedTokens | null }> {
    const passwordHash = await this.passwords.hash(input.password);
    // Teachers who sign up themselves wait for an admin to switch the account on.
    const needsApproval = input.role === 'TEACHER';
    let user: User;
    try {
      user = await this.prisma.user.create({
        data: {
          name: input.name,
          email: input.email,
          role: input.role,
          phone: input.phone ?? null,
          gender: input.gender ?? null,
          ...studentFields(input),
          passwordHash,
          passwordChangedAt: new Date(),
          isActive: !needsApproval,
          lastLoginAt: needsApproval ? null : new Date(),
          termsAcceptedAt: input.acceptTerms ? new Date() : null,
        },
      });
    } catch (err) {
      if (isUniqueViolation(err) && uniqueTarget(err).includes('phone')) {
        throw new ConflictException({
          code: 'PHONE_IN_USE',
          message: 'Another account already uses this phone number',
          fieldErrors: { phone: ['Another account already uses this phone number'] },
        });
      }
      if (isUniqueViolation(err)) {
        throw new ConflictException({
          code: 'EMAIL_IN_USE',
          message: 'An account with this email already exists',
        });
      }
      throw err;
    }
    const [tokens] = await Promise.all([
      needsApproval ? null : this.sessions.create(user, meta),
      this.audit.log({
        action: 'auth.register',
        actorId: user.id,
        targetType: 'User',
        targetId: user.id,
        metadata: { role: user.role, ...(needsApproval ? { pendingApproval: true } : {}) },
        ip: meta.ip,
      }),
    ]);
    return { user, tokens };
  }

  async login(input: LoginInput, meta: ClientMeta): Promise<{ user: User; tokens: IssuedTokens }> {
    // Per-account lockout (the per-IP limit is kept loose because schools and mobile
    // networks put many students behind one IP address).
    const failKey = `login:fail:${input.email}:${meta.ip ?? 'unknown'}`;
    const accountKey = `login:fail:${input.email}`;
    const [failures = 0, accountFailures = 0] = (await this.redis.mget(failKey, accountKey)).map((v) => Number(v ?? 0));
    const lockedKey = failures >= MAX_LOGIN_FAILURES ? failKey : accountFailures >= MAX_ACCOUNT_FAILURES ? accountKey : null;
    if (lockedKey) {
      const retryAfter = Math.max(await this.redis.ttl(lockedKey), 1);
      throw new HttpException(
        {
          code: 'TOO_MANY_ATTEMPTS',
          message: `Too many failed sign-in attempts. Try again in ${Math.ceil(retryAfter / 60)} minute(s).`,
          retryAfterSeconds: retryAfter,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const user = await this.users.findByEmail(input.email);
    const ok = await this.passwords.verify(user?.passwordHash, input.password);
    if (!user || !ok) {
      await this.redis
        .multi()
        .incr(failKey)
        .expire(failKey, LOGIN_LOCKOUT_SECONDS)
        .incr(accountKey)
        .expire(accountKey, LOGIN_LOCKOUT_SECONDS)
        .exec();
      await this.audit.log({
        action: 'auth.login_failed',
        actorId: user?.id ?? null,
        metadata: { email: input.email },
        ip: meta.ip,
      });
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Email or password is incorrect',
      });
    }
    if (!user.isActive) {
      if (isPendingTeacher({ ...user, createdBy: user.createdById })) {
        throw new ForbiddenException({
          code: 'ACCOUNT_PENDING',
          message: 'Your teacher account is waiting for approval. You can sign in once an admin approves it.',
        });
      }
      throw new ForbiddenException({
        code: 'ACCOUNT_DISABLED',
        message: 'This account has been disabled',
      });
    }

    const synced = await this.users.syncGrade(user);
    // Independent writes run together instead of one after another.
    const lastLoginAt = new Date();
    const [tokens] = await Promise.all([
      this.sessions.create(user, meta),
      this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt } }),
      this.redis.del(failKey),
      this.audit.log({ action: 'auth.login', actorId: user.id, ip: meta.ip }),
    ]);
    return { user: { ...synced, lastLoginAt }, tokens };
  }

  refresh(refreshToken: string | undefined, meta: ClientMeta) {
    if (!refreshToken) {
      throw new UnauthorizedException({ code: 'SESSION_INVALID', message: 'Please sign in again' });
    }
    return this.sessions.rotate(refreshToken, meta);
  }

  async logout(refreshToken: string | undefined, meta: ClientMeta) {
    const userId = await this.sessions.revokeByRefreshToken(refreshToken);
    if (userId) await this.audit.log({ action: 'auth.logout', actorId: userId, ip: meta.ip });
  }

  async me(userId: string) {
    const user = await this.users.findById(userId);
    if (!user) throw new NotFoundException();
    return this.users.syncGrade(user);
  }

  /** Also used to replace an admin-issued temporary password. Signs out every other device. */
  async changePassword(
    userId: string,
    sessionId: string,
    input: ChangePasswordInput,
    meta: ClientMeta,
  ) {
    const user = await this.me(userId);
    if (!(await this.passwords.verify(user.passwordHash, input.currentPassword))) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Current password is incorrect',
      });
    }
    const passwordHash = await this.passwords.hash(input.newPassword);
    const updated = await this.prisma.$transaction(async (tx) => {
      const u = await tx.user.update({
        where: { id: userId },
        data: { passwordHash, mustChangePassword: false, passwordChangedAt: new Date() },
      });
      await this.sessions.revokeAllForUser(userId, sessionId, tx);
      await this.audit.log({ action: 'auth.password_changed', actorId: userId, ip: meta.ip }, tx);
      return u;
    });
    return updated;
  }

  async listSessions(userId: string, currentSessionId: string): Promise<SessionInfo[]> {
    const sessions = await this.sessions.listActive(userId);
    return sessions.map((s) => ({
      id: s.id,
      deviceName: s.deviceName,
      userAgent: s.userAgent,
      ip: s.ip,
      lastUsedAt: s.lastUsedAt.toISOString(),
      createdAt: s.createdAt.toISOString(),
      current: s.id === currentSessionId,
    }));
  }

  async revokeSession(userId: string, sessionId: string, meta: ClientMeta) {
    const { count } = await this.prisma.session.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (count === 0)
      throw new NotFoundException({ code: 'SESSION_NOT_FOUND', message: 'Session not found' });
    await this.audit.log({
      action: 'auth.session_revoked',
      actorId: userId,
      targetType: 'Session',
      targetId: sessionId,
      ip: meta.ip,
    });
  }
}

/** Grade, level, stream and medium for a new student. Older apps send level (O/L / A/L) instead of a grade. */
function studentFields(input: RegisterInput) {
  if (input.role !== 'STUDENT') return {};
  const grade = input.grade ?? (input.level === 'AL' ? 'AL' : null);
  const level = grade ? levelForGrade(grade) : (input.level ?? null);
  return {
    grade,
    gradeYear: grade ? sriLankaYear() : null,
    level,
    stream: level === 'AL' ? (input.stream ?? null) : null,
    medium: input.medium ?? null,
  };
}

function uniqueTarget(err: unknown): string {
  const target = (err as { meta?: { target?: unknown } }).meta?.target;
  return Array.isArray(target) ? target.join(',') : String(target ?? '');
}

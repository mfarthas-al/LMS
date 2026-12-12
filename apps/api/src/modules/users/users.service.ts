import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { User } from '@prisma/client';
import {
  currentGrade,
  levelForGrade,
  sriLankaYear,
  type Address,
  type AdminUserRow,
  type AuthUser,
  type District,
  type Gender,
  type Medium,
  type ProfileUpdate,
  type Stream,
  type StudentGrade,
  type UserProfile,
} from '@lms/shared';
import { isUniqueViolation } from '../../common/prisma-errors';
import type { RequestUser } from '../../common/types/request-user';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../audit/audit.service';

/** User profiles (student / teacher / admin / super admin). */
@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  findById(id: string) {
    return this.prisma.user.findUnique({ where: { id } });
  }

  findByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  }

  /** Safe public shape of the signed-in user. Never includes the password hash. */
  toAuthUser(user: User): AuthUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      mustChangePassword: user.mustChangePassword,
      needsDetails: needsDetails(user),
    };
  }

  /**
   * Students move up a grade each January. Called on sign-in and /auth/me, so the stored grade (and
   * the level used to match subjects) is right for the current school year. A student who moves past
   * grade 11 becomes A/L without a stream, so they're asked for it (needsDetails).
   */
  async syncGrade(user: User, now = new Date()): Promise<User> {
    if (user.role !== 'STUDENT' || !user.grade || !user.gradeYear) return user;
    const year = sriLankaYear(now);
    const grade = currentGrade(user.grade as StudentGrade, user.gradeYear, year);
    if (grade === user.grade && year === user.gradeYear) return user;
    return this.prisma.user.update({
      where: { id: user.id },
      data: {
        grade,
        gradeYear: year,
        level: levelForGrade(grade),
        ...(grade !== 'AL' ? { stream: null } : {}),
      },
    });
  }

  async profile(userId: string): Promise<UserProfile> {
    const user = await this.findById(userId);
    if (!user) throw new NotFoundException();
    return toProfile(user);
  }

  /**
   * Profile page and "Complete your profile". Grade, stream and medium are for students only.
   * Changing the grade resets the year it counts from; leaving A/L clears the stream.
   */
  async updateProfile(actor: RequestUser, input: ProfileUpdate, ip?: string): Promise<UserProfile> {
    const user = await this.findById(actor.id);
    if (!user) throw new NotFoundException();
    const student = user.role === 'STUDENT';
    if (!student && (input.grade !== undefined || input.stream !== undefined || input.medium !== undefined)) {
      throw new BadRequestException({ code: 'STUDENTS_ONLY', message: 'Grade, stream and medium are for students.' });
    }

    const grade = (input.grade ?? user.grade) as StudentGrade | null;
    const stream = grade === 'AL' ? (input.stream !== undefined ? input.stream : user.stream) : null;
    if (student && grade === 'AL' && !stream) {
      throw new BadRequestException({
        code: 'STREAM_REQUIRED',
        message: 'Choose your A/L stream',
        fieldErrors: { stream: ['Choose your A/L stream'] },
      });
    }

    const data: Parameters<typeof this.prisma.user.update>[0]['data'] = {};
    if (input.name !== undefined) data.name = input.name;
    if (input.phone !== undefined && input.phone !== user.phone) {
      data.phone = input.phone;
      data.phoneVerified = false;
    }
    if (input.gender !== undefined) data.gender = input.gender;
    if (input.medium !== undefined) data.medium = input.medium;
    if (student && (input.grade !== undefined || input.stream !== undefined)) {
      if (input.grade !== undefined && input.grade !== user.grade) data.gradeYear = sriLankaYear();
      data.grade = grade;
      data.level = grade ? levelForGrade(grade) : null;
      data.stream = stream;
    }
    if (input.address !== undefined) {
      const a = input.address;
      Object.assign(data, {
        addressLine1: a?.line1 ?? null,
        addressLine2: a?.line2 ?? null,
        city: a?.city ?? null,
        district: a?.district ?? null,
        postalCode: a?.postalCode ?? null,
      });
    }

    const fields = Object.keys(data).filter((k) => !['phoneVerified', 'gradeYear', 'level'].includes(k));
    if (fields.length === 0) return toProfile(user);
    let updated: User;
    try {
      updated = await this.prisma.user.update({ where: { id: user.id }, data });
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictException({
          code: 'PHONE_IN_USE',
          message: 'Another account already uses this phone number',
          fieldErrors: { phone: ['Another account already uses this phone number'] },
        });
      }
      throw err;
    }
    // Which fields changed, never their values (addresses and phone numbers stay out of the trail).
    const changed = [...new Set(fields.map((k) => (k.startsWith('address') || ['city', 'district', 'postalCode'].includes(k) ? 'address' : k)))];
    await this.audit.log({
      action: 'profile.updated',
      actorId: user.id,
      targetType: 'User',
      targetId: user.id,
      metadata: { fields: changed.join(', ') },
      ip,
    });
    return toProfile(updated);
  }

  toAdminRow(user: User & { createdBy?: { id: string; name: string } | null }): AdminUserRow {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      mustChangePassword: user.mustChangePassword,
      lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
      createdAt: user.createdAt.toISOString(),
      createdBy: user.createdBy ? { id: user.createdBy.id, name: user.createdBy.name } : null,
    };
  }
}

/** Details everyone gives at sign-up (students: grade, stream, medium too) and that are still missing. */
export function needsDetails(u: Pick<User, 'role' | 'phone' | 'gender' | 'grade' | 'stream' | 'medium'>): boolean {
  if (!u.phone || !u.gender) return true;
  if (u.role !== 'STUDENT') return false;
  return !u.grade || !u.medium || (u.grade === 'AL' && !u.stream);
}

/** The postal address as one block of text, e.g. for a handout label. */
export function formatAddress(u: Pick<User, 'name' | 'addressLine1' | 'addressLine2' | 'city' | 'district' | 'postalCode'>): string | null {
  if (!u.addressLine1 || !u.city) return null;
  return [u.name, u.addressLine1, u.addressLine2, [u.city, u.postalCode].filter(Boolean).join(' '), u.district ? `${u.district} District` : null]
    .filter(Boolean)
    .join('\n');
}

function toProfile(u: User): UserProfile {
  const address: Address | null =
    u.addressLine1 && u.city && u.district
      ? { line1: u.addressLine1, line2: u.addressLine2, city: u.city, district: u.district as District, postalCode: u.postalCode }
      : null;
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    phone: u.phone,
    gender: u.gender as Gender | null,
    grade: u.grade as StudentGrade | null,
    stream: u.stream as Stream | null,
    medium: u.medium as Medium | null,
    address,
  };
}

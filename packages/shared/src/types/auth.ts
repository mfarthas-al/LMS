import type { Gender, Medium, Stream, StudentGrade } from '../constants/courses';
import type { Role } from '../constants/roles';
import type { Address } from '../schemas/profile';

/** Claims inside the short-lived access token. Keep it small — no personal data. */
export interface JwtPayload {
  sub: string; // user id
  role: Role;
  sid: string; // session id (one per device)
}

/** The signed-in user as returned by the API (never contains secrets). */
export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  mustChangePassword: boolean;
  /**
   * Phone, gender (and for students grade, stream, medium) are missing: the app asks for them on a
   * "Complete your profile" screen. Also true when a student has just moved up to A/L and needs a stream.
   */
  needsDetails: boolean;
}

/** Profile page data for the signed-in user. */
export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: Role;
  phone: string | null;
  gender: Gender | null;
  /** Students only. */
  grade: StudentGrade | null;
  stream: Stream | null;
  medium: Medium | null;
  /** Postal address for printed handouts; null until added. */
  address: Address | null;
}

export type HandoutStatus = 'REQUESTED' | 'POSTED';

/** Staff list of handouts to post. */
export interface HandoutRequestRow {
  id: string;
  status: HandoutStatus;
  requestedAt: string;
  postedAt: string | null;
  /** Copied from the student's profile when they asked. */
  address: string;
  student: { id: string; name: string; phone: string | null; email: string };
  unit: { id: string; title: string; number: number };
  course: { id: string; title: string };
  postedBy: { id: string; name: string } | null;
}

/** Login / register / refresh response. Tokens are only included for mobile clients. */
export interface AuthResponse {
  user: AuthUser;
  accessToken?: string;
  refreshToken?: string;
  /** Teacher sign-ups: the account waits for an admin to approve it; no session is started. */
  pendingApproval?: boolean;
}

export interface SessionInfo {
  id: string;
  deviceName: string | null;
  userAgent: string | null;
  ip: string | null;
  lastUsedAt: string;
  createdAt: string;
  current: boolean;
}

/**
 * A teacher who signed up themselves and hasn't been approved yet: switched off, never signed in,
 * not created by an admin.
 */
export function isPendingTeacher(u: { role: string; isActive: boolean; lastLoginAt: string | Date | null; createdBy?: unknown }): boolean {
  return u.role === 'TEACHER' && !u.isActive && !u.lastLoginAt && !u.createdBy;
}

export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  createdBy: { id: string; name: string } | null;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** Returned once when an admin creates an account. The temporary password is never shown again. */
export interface AdminCreateUserResponse {
  user: AdminUserRow;
  temporaryPassword: string;
}

/** Header mobile apps send so the API returns tokens in the body instead of cookies. */
export const CLIENT_TYPE_HEADER = 'x-client-type';

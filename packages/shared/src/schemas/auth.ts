import { z } from 'zod';
import { sriLankaPhoneSchema } from './phone';
import { genderSchema, mediumSchema, streamSchema, studentGradeSchema } from './profile';
import { ROLES, SELF_REGISTER_ROLES } from '../constants/roles';

export const passwordSchema = z
  .string()
  .min(8, 'At least 8 characters')
  .max(128)
  .regex(/[A-Za-z]/, 'Must contain a letter')
  .regex(/\d/, 'Must contain a number');

const emailSchema = z.string().trim().toLowerCase().email('Enter a valid email');
const nameSchema = z.string().trim().min(2, 'At least 2 characters').max(100);

/**
 * Public sign-up. Only STUDENT or TEACHER can be chosen here.
 * The API accepts the profile details as optional so older app versions (which only send level and
 * stream) keep working; anything missing is asked on a "Complete your profile" screen. The web and
 * new app versions validate with registerFormSchema, where they're required.
 */
const registerFields = {
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  role: z.enum(SELF_REGISTER_ROLES).default('STUDENT'),
  phone: sriLankaPhoneSchema.optional(),
  gender: genderSchema.optional(),
  /** Students: Grade 1-11 or "AL". */
  grade: studentGradeSchema.optional(),
  stream: streamSchema.optional(),
  medium: mediumSchema.optional(),
  /** Older apps: O/L or A/L instead of a grade. Ignored when a grade is given. */
  level: z.enum(['OL', 'AL']).optional(),
  /** Optional label shown in "Signed-in devices", e.g. "Pixel 7" (sent by the mobile app). */
  deviceName: z.string().trim().max(100).optional(),
  /** Ticked "I agree to the terms and privacy policy". Required on the web form; older apps don't send it. */
  acceptTerms: z.boolean().optional(),
};

function checkRegister(v: { role: string; grade?: string; level?: string; stream?: string }, ctx: z.RefinementCtx) {
  const isAL = v.grade ? v.grade === 'AL' : v.level === 'AL';
  if (v.role === 'STUDENT' && isAL && !v.stream) {
    ctx.addIssue({ code: 'custom', path: ['stream'], message: 'Choose your A/L stream' });
  }
  if (v.stream && (v.role !== 'STUDENT' || !isAL)) {
    ctx.addIssue({ code: 'custom', path: ['stream'], message: 'Only A/L students choose a stream' });
  }
}

export const registerSchema = z.object(registerFields).superRefine(checkRegister);

/** Sign-up form: phone and gender for everyone; grade and medium for students too. */
export const registerFormSchema = z
  .object({ ...registerFields, phone: sriLankaPhoneSchema, gender: genderSchema })
  .superRefine((v, ctx) => {
    checkRegister(v, ctx);
    if (v.acceptTerms !== true) {
      ctx.addIssue({ code: 'custom', path: ['acceptTerms'], message: 'Tick the box to agree to the terms and privacy policy' });
    }
    if (v.role === 'STUDENT' && !v.grade) ctx.addIssue({ code: 'custom', path: ['grade'], message: 'Choose your grade' });
    if (v.role === 'STUDENT' && !v.medium) ctx.addIssue({ code: 'custom', path: ['medium'], message: 'Choose your medium' });
  });

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Enter your password').max(128),
  /** Optional label shown in the "active devices" list, e.g. "Pixel 7". */
  deviceName: z.string().trim().max(100).optional(),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password').max(128),
    newPassword: passwordSchema,
  })
  .refine((v) => v.currentPassword !== v.newPassword, {
    message: 'New password must be different',
    path: ['newPassword'],
  });

/** Mobile sends its refresh token in the body; web uses the httpOnly cookie instead. */
export const refreshSchema = z.object({ refreshToken: z.string().min(1).max(512).optional() });

/** Admin area: create an account. Which roles are allowed is checked server-side (CREATABLE_ROLES). */
export const adminCreateUserSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  role: z.enum(ROLES),
});

export const adminListUsersSchema = z.object({
  role: z.enum(ROLES).optional(),
  search: z.string().trim().max(100).optional(),
  /** active = switched on; pending = self-registered teacher waiting for approval; disabled = switched off. */
  status: z.enum(['active', 'pending', 'disabled']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const adminSetUserStatusSchema = z.object({ isActive: z.boolean() });

export type RegisterInput = z.infer<typeof registerSchema>;
export type RegisterFormInput = z.input<typeof registerFormSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type AdminCreateUserInput = z.infer<typeof adminCreateUserSchema>;
export type AdminListUsersInput = z.infer<typeof adminListUsersSchema>;

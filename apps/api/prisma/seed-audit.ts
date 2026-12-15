/**
 * LOCAL DEVELOPMENT ONLY: test accounts for an outside tester (e.g. an audit agent), one or two per role.
 *
 *   pnpm prisma:seed:audit
 *
 * Creates or resets (safe to re-run; each run gives every account a NEW random password):
 *   audit.student1@lms.local   STUDENT  A/L Physical Science, Sinhala, details filled in
 *   audit.student2@lms.local   STUDENT  second student, for checking one student can't see another's data
 *   audit.teacher1@lms.local   TEACHER  approved, with one draft subject of their own
 *   audit.teacher2@lms.local   TEACHER  approved, with one draft subject, to try editing teacher1's
 *   audit.admin@lms.local      ADMIN
 *   audit.superadmin@lms.local SUPER_ADMIN  (finance pages)
 * Writes the sign-in details to prisma/audit-accounts.local.txt, which git ignores.
 * Refuses to run when NODE_ENV=production. Never run it against the live database.
 */
import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';
import { sriLankaYear, subjectName } from '@lms/shared';

const prisma = new PrismaClient();

type Account = {
  email: string;
  name: string;
  role: 'STUDENT' | 'TEACHER' | 'ADMIN' | 'SUPER_ADMIN';
  phone: string;
  gender: 'MALE' | 'FEMALE';
  student?: { grade: string; level: string; stream: string | null; medium: string };
  draftSubject?: string;
};

const ACCOUNTS: Account[] = [
  { email: 'audit.student1@lms.local', name: 'Audit Student One', role: 'STUDENT', phone: '+94770000101', gender: 'FEMALE', student: { grade: 'AL', level: 'AL', stream: 'PHYSICAL_SCIENCE', medium: 'SINHALA' } },
  { email: 'audit.student2@lms.local', name: 'Audit Student Two', role: 'STUDENT', phone: '+94770000102', gender: 'MALE', student: { grade: 'G11', level: 'OL', stream: null, medium: 'ENGLISH' } },
  { email: 'audit.teacher1@lms.local', name: 'Audit Teacher One', role: 'TEACHER', phone: '+94770000201', gender: 'FEMALE', draftSubject: 'Chemistry' },
  { email: 'audit.teacher2@lms.local', name: 'Audit Teacher Two', role: 'TEACHER', phone: '+94770000202', gender: 'MALE', draftSubject: 'Biology' },
  { email: 'audit.admin@lms.local', name: 'Audit Admin', role: 'ADMIN', phone: '+94770000301', gender: 'MALE' },
  { email: 'audit.superadmin@lms.local', name: 'Audit Super Admin', role: 'SUPER_ADMIN', phone: '+94770000401', gender: 'FEMALE' },
];

/** 16 characters with upper, lower and digits, so it passes the password rules. */
function newPassword(): string {
  return `Au${randomBytes(9).toString('base64url').replace(/[-_]/g, 'x')}7q`;
}

async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('Audit accounts must never be seeded in production.');
  const now = new Date();
  const lines: string[] = [];

  for (const a of ACCOUNTS) {
    const password = newPassword();
    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    const s = a.student;
    const data = {
      name: a.name,
      role: a.role,
      phone: a.phone,
      gender: a.gender,
      passwordHash,
      passwordChangedAt: now,
      mustChangePassword: false,
      isActive: true,
      emailVerified: true,
      // lastLoginAt set so teachers never look "waiting for approval".
      lastLoginAt: now,
      grade: s?.grade ?? null,
      gradeYear: s ? sriLankaYear(now) : null,
      level: s?.level ?? null,
      stream: s?.stream ?? null,
      medium: s?.medium ?? null,
    };
    const user = await prisma.user.upsert({ where: { email: a.email }, create: { email: a.email, ...data }, update: data });
    // Signing out old sessions makes a re-run take effect at once.
    await prisma.session.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: now } });

    if (a.draftSubject) {
      const exists = await prisma.course.findFirst({ where: { teacherId: user.id } });
      if (!exists) {
        await prisma.course.create({
          data: {
            teacherId: user.id,
            title: subjectName({ subject: a.draftSubject, level: 'AL', grade: '2027', medium: 'ENGLISH' }),
            description: `Test subject owned by ${a.name}.`,
            grade: '2027',
            subject: a.draftSubject,
            level: 'AL',
            stream: 'BIO_SCIENCE',
            medium: 'ENGLISH',
            priceCents: 200000,
            isPublished: false,
          },
        });
      }
    }
    lines.push(`${a.role.padEnd(12)} ${a.email.padEnd(28)} ${password}`);
  }

  const file = join(__dirname, 'audit-accounts.local.txt');
  writeFileSync(
    file,
    [
      'LOCAL TEST ACCOUNTS ONLY - http://localhost:3000/login',
      'Re-running pnpm prisma:seed:audit gives every account a new password.',
      '',
      'ROLE         EMAIL                        PASSWORD',
      ...lines,
      '',
    ].join('\n'),
  );
  console.log(`Created or reset ${ACCOUNTS.length} audit accounts. Sign-in details: ${file}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

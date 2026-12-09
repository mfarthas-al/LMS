/**
 * LOCAL DEVELOPMENT ONLY: fills the database with realistic demo data so the UI can be
 * developed and reviewed without creating everything by hand.
 *
 *   pnpm db:seed:demo
 *
 * Creates (once; re-running does nothing if the demo teacher already exists):
 *   - demo.teacher@lms.local (TEACHER) with 6 published courses, units and lessons
 *   - demo.student@lms.local (STUDENT) enrolled in two courses, with one payment in review
 *     and one rejected
 * Both accounts use DEMO_PASSWORD from .env. Refuses to run when NODE_ENV=production.
 */
import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';
import { passwordSchema, subjectName } from '@lms/shared';

const prisma = new PrismaClient();

const TEACHER_EMAIL = 'demo.teacher@lms.local';
const STUDENT_EMAIL = 'demo.student@lms.local';
// Public demo video (Big Buck Bunny, Blender Foundation). Lessons need a video to be playable.
const DEMO_VIDEO = 'aqz-KE-bpKQ';

type DemoCourse = {
  title: string;
  description: string;
  grade: string;
  subject: string;
  medium: 'SINHALA' | 'TAMIL' | 'ENGLISH';
  level: 'OL' | 'AL';
  /** A/L only. */
  stream?: 'PHYSICAL_SCIENCE' | 'BIO_SCIENCE' | 'COMMERCE' | 'ARTS' | 'TECHNOLOGY';
  priceCents: number;
  units: { title: string; lessons: string[] }[];
};

const COURSES: DemoCourse[] = [
  {
    title: 'Combined Mathematics — Complete A/L Theory',
    description:
      'A structured path through the full A/L Combined Mathematics syllabus: pure mathematics and applied mathematics, with worked past-paper questions in every unit.',
    grade: '2027',
    subject: 'Combined Mathematics',
    level: 'AL', stream: 'PHYSICAL_SCIENCE',
    medium: 'SINHALA',
    priceCents: 350000,
    units: [
      { title: 'Functions and Graphs', lessons: ['Course introduction', 'Domain and range', 'Inverse functions', 'Graph transformations'] },
      { title: 'Differentiation', lessons: ['Limits and continuity', 'First principles', 'Chain rule', 'Rates of change'] },
      { title: 'Statics', lessons: ['Forces as vectors', 'Equilibrium of a particle', 'Friction'] },
    ],
  },
  {
    title: 'Physics for A/L — Mechanics and Waves',
    description: 'Concept-first physics lessons with clear diagrams, practical examples and exam technique.',
    grade: '2027',
    subject: 'Physics',
    level: 'AL', stream: 'PHYSICAL_SCIENCE',
    medium: 'ENGLISH',
    priceCents: 300000,
    units: [
      { title: 'Measurement', lessons: ['Units and dimensions', 'Errors and uncertainty'] },
      { title: 'Mechanics', lessons: ['Kinematics', 'Newton’s laws', 'Work, energy and power'] },
      { title: 'Waves', lessons: ['Wave properties', 'Sound', 'Interference'] },
    ],
  },
  {
    title: 'O/L Science — Chemistry Essentials',
    description: 'Everything you need for the chemistry section of O/L Science, explained step by step.',
    grade: '2027',
    subject: 'Science',
    level: 'OL',
    medium: 'TAMIL',
    priceCents: 250000,
    units: [
      { title: 'Matter', lessons: ['States of matter', 'Atomic structure'] },
      { title: 'Reactions', lessons: ['Chemical equations', 'Acids and bases', 'Revision quiz walkthrough'] },
    ],
  },
  {
    title: 'ICT Fundamentals',
    description: 'A free starter course covering computer basics, the internet and safe online habits.',
    grade: '2028',
    subject: 'ICT',
    level: 'OL',
    medium: 'ENGLISH',
    priceCents: 0,
    units: [{ title: 'Getting started', lessons: ['What is a computer?', 'Files and folders', 'Staying safe online'] }],
  },
  {
    title: 'English Language — O/L Writing Skills',
    description: 'Essay structure, letters and comprehension practice for the O/L English paper.',
    grade: '2027',
    subject: 'English',
    level: 'OL',
    medium: 'ENGLISH',
    priceCents: 200000,
    units: [
      { title: 'Writing', lessons: ['Planning an essay', 'Formal letters'] },
      { title: 'Reading', lessons: ['Comprehension strategies', 'Summary writing'] },
    ],
  },
  {
    title: 'Biology A/L — Cell Biology and Genetics',
    description: 'Detailed biology lessons with diagrams and model answers for structured and essay questions.',
    grade: '2026',
    subject: 'Biology',
    level: 'AL', stream: 'BIO_SCIENCE',
    medium: 'SINHALA',
    priceCents: 400000,
    units: [
      { title: 'The cell', lessons: ['Cell structure', 'Cell division'] },
      { title: 'Genetics', lessons: ['Mendelian inheritance', 'DNA and protein synthesis'] },
    ],
  },
];

async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('Demo data must never be seeded in production.');
  const password = process.env.DEMO_PASSWORD;
  if (!password) throw new Error('Set DEMO_PASSWORD in .env (used for the demo teacher and student).');
  const strength = passwordSchema.safeParse(password);
  if (!strength.success) {
    throw new Error(`DEMO_PASSWORD is too weak: ${strength.error.issues.map((i) => i.message).join(', ')}`);
  }

  const existing = await prisma.user.findUnique({ where: { email: TEACHER_EMAIL } });
  if (existing) {
    // Older demo data has no level/stream: fill them in where still empty, change nothing else.
    let filled = 0;
    for (const c of COURSES) {
      const res = await prisma.course.updateMany({
        where: { teacherId: existing.id, title: c.title, level: null },
        data: { level: c.level, stream: c.stream ?? null },
      });
      filled += res.count;
    }
    console.log(`Demo data already exists — left unchanged${filled ? ` (added level/stream to ${filled} courses)` : ''}.`);
    return;
  }

  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  const now = new Date();
  const teacher = await prisma.user.create({
    data: { email: TEACHER_EMAIL, name: 'Nimal Perera', role: 'TEACHER', passwordHash, passwordChangedAt: now, emailVerified: true },
  });
  const student = await prisma.user.create({
    data: { email: STUDENT_EMAIL, name: 'Ayesha Fernando', role: 'STUDENT', passwordHash, passwordChangedAt: now, emailVerified: true },
  });

  const courseIds: string[] = [];
  for (const c of COURSES) {
    // Units are what students buy: share the course price across its units (whole rupees),
    // and give 10% off for buying every unit together.
    const unitPrice = Math.round(c.priceCents / c.units.length / 100) * 100;
    const discountPercent = c.priceCents > 0 ? 10 : 0;
    const allUnitsCents = Math.round((unitPrice * c.units.length * (100 - discountPercent)) / 100 / 100) * 100;
    const course = await prisma.course.create({
      data: {
        teacherId: teacher.id,
        title: subjectName({ subject: c.subject, level: c.level, grade: c.grade, medium: c.medium }),
        description: c.description,
        grade: c.grade,
        subject: c.subject,
        medium: c.medium,
        level: c.level,
        stream: c.stream ?? null,
        priceCents: allUnitsCents,
        discountPercent,
        isPublished: true,
        publishedAt: now,
        units: {
          create: c.units.map((u, ui) => ({
            title: u.title,
            priceCents: unitPrice,
            position: ui + 1,
            lessons: {
              create: u.lessons.map((title, li) => ({
                title,
                position: li + 1,
                isFreePreview: ui === 0 && li === 0,
                youtubeVideoId: DEMO_VIDEO,
                description: li === 0 ? `Notes for “${title}”: key ideas, definitions and a short summary.` : null,
              })),
            },
          })),
        },
      },
    });
    courseIds.push(course.id);
  }
  const [maths, physics, chemistry, ict] = courseIds as [string, string, string, string];

  // Enrolled through an approved bank slip.
  const approved = await prisma.payment.create({
    data: {
      studentId: student.id,
      courseId: maths,
      method: 'MANUAL',
      status: 'SUCCESS',
      amountCents: 350000,
      slipAmountCents: 350000,
      slipReference: 'BOC-204518',
      paidAt: now,
      reviewedAt: now,
    },
  });
  await prisma.enrollment.create({ data: { studentId: student.id, courseId: maths, paymentId: approved.id } });
  // Free course.
  await prisma.enrollment.create({ data: { studentId: student.id, courseId: ict } });
  // Waiting for an admin.
  await prisma.payment.create({
    data: {
      studentId: student.id,
      courseId: physics,
      method: 'MANUAL',
      status: 'PENDING_REVIEW',
      amountCents: 300000,
      slipAmountCents: 300000,
      slipReference: 'COM-88231',
      paidAt: now,
    },
  });
  // Rejected.
  await prisma.payment.create({
    data: {
      studentId: student.id,
      courseId: chemistry,
      method: 'MANUAL',
      status: 'REJECTED',
      amountCents: 250000,
      slipAmountCents: 200000,
      slipReference: 'SAM-1102',
      paidAt: now,
      reviewedAt: now,
      rejectReason: 'The amount on the slip does not match the course fee.',
    },
  });

  console.log(`Created demo data: ${TEACHER_EMAIL}, ${STUDENT_EMAIL} and ${COURSES.length} courses.`);
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

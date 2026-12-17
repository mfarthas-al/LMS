/** Language a course is taught in. */
export const MEDIUMS = ['SINHALA', 'TAMIL', 'ENGLISH'] as const;
export type Medium = (typeof MEDIUMS)[number];

export const MEDIUM_LABEL: Record<Medium, string> = {
  SINHALA: 'Sinhala',
  TAMIL: 'Tamil',
  ENGLISH: 'English',
};

/**
 * A subject's level: school grades 1-9, O/L (grades 10 and 11) or A/L (Advanced Level).
 * Students are matched to subjects of their level.
 */
export const LEVELS = ['G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7', 'G8', 'G9', 'OL', 'AL'] as const;
export type Level = (typeof LEVELS)[number];

export const LEVEL_LABEL: Record<Level, string> = {
  G1: 'Grade 1',
  G2: 'Grade 2',
  G3: 'Grade 3',
  G4: 'Grade 4',
  G5: 'Grade 5',
  G6: 'Grade 6',
  G7: 'Grade 7',
  G8: 'Grade 8',
  G9: 'Grade 9',
  OL: 'O/L',
  AL: 'A/L',
};

/** O/L and A/L subjects belong to an exam year; grade 1-9 subjects don't need one. */
export const isExamLevel = (level: Level | null | undefined): level is 'OL' | 'AL' => level === 'OL' || level === 'AL';

/** A/L streams. Only A/L has streams; an O/L course or student never has one. */
export const STREAMS = ['PHYSICAL_SCIENCE', 'BIO_SCIENCE', 'COMMERCE', 'ARTS', 'TECHNOLOGY'] as const;
export type Stream = (typeof STREAMS)[number];

export const STREAM_LABEL: Record<Stream, string> = {
  PHYSICAL_SCIENCE: 'Physical Science',
  BIO_SCIENCE: 'Bio Science',
  COMMERCE: 'Commerce',
  ARTS: 'Arts',
  TECHNOLOGY: 'Technology',
};

/** "Grade 7", "O/L", "A/L", "A/L Physical Science" — or null when the level is unknown. */
export function levelStreamLabel(level: Level | null, stream: Stream | null): string | null {
  if (!level) return null;
  if (level === 'AL' && stream) return `A/L ${STREAM_LABEL[stream]}`;
  return LEVEL_LABEL[level];
}

/**
 * A subject's name, built from its fields so it never disagrees with them:
 * "ICT · O/L 2027 · Sinhala", "Maths · Grade 7 · Tamil". A level typed into the year ("A/L 2027")
 * isn't repeated, and grade 1-9 subjects have no year.
 */
export function subjectName(f: { subject: string; level: Level; grade?: string | null; medium: Medium }): string {
  const year = isExamLevel(f.level) ? (f.grade ?? '').trim().replace(/^(O\/L|A\/L)\s*/i, '').trim() : '';
  return [f.subject.trim(), [LEVEL_LABEL[f.level], year].filter(Boolean).join(' '), MEDIUM_LABEL[f.medium]].join(' · ');
}

/** Prices are stored in LKR cents. Upper bound: Rs. 1,000,000. */
export const MAX_PRICE_CENTS = 100_000_000;

/** Highest "buy all units" discount a course can have. */
export const MAX_DISCOUNT_PERCENT = 90;

/**
 * Price of several units bought together: their total minus the course's "buy all" discount,
 * rounded to whole rupees. The API and the apps both use this, so the numbers always match.
 */
export function bundlePriceCents(unitPricesCents: number[], discountPercent: number): number {
  const total = unitPricesCents.reduce((sum, p) => sum + p, 0);
  const pct = Math.min(Math.max(Math.round(discountPercent), 0), MAX_DISCOUNT_PERCENT);
  return Math.round((total * (100 - pct)) / 100 / 100) * 100;
}

/** "Rs. 2,500" / "Rs. 2,500.50" / "Free". */
export function formatLkr(cents: number): string {
  if (cents === 0) return 'Free';
  const rupees = cents / 100;
  return `Rs. ${rupees.toLocaleString('en-LK', {
    minimumFractionDigits: Number.isInteger(rupees) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * A student's school grade, picked at sign-up: Grade 1-11 or A/L (grades 12-13 are just "A/L").
 * Stored as "1".."11" or "AL".
 */
export const STUDENT_GRADES = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', 'AL'] as const;
export type StudentGrade = (typeof STUDENT_GRADES)[number];

export const STUDENT_GRADE_LABEL: Record<StudentGrade, string> = Object.fromEntries(
  STUDENT_GRADES.map((g) => [g, g === 'AL' ? 'A/L (Grade 12-13)' : `Grade ${g}`]),
) as Record<StudentGrade, string>;

/** Which subjects a grade sees: grades 1-9 their own grade, 10-11 O/L, A/L A/L. */
export function levelForGrade(grade: StudentGrade): Level {
  if (grade === 'AL') return 'AL';
  const n = Number(grade);
  return n >= 10 ? 'OL' : (`G${n}` as Level);
}

/**
 * The grade now, for a grade set in `setYear`: students move up one grade each January.
 * After grade 11 a student goes to A/L (and is asked for their stream); A/L stays A/L.
 */
export function currentGrade(grade: StudentGrade, setYear: number, nowYear: number): StudentGrade {
  if (grade === 'AL' || nowYear <= setYear) return grade;
  const n = Number(grade) + (nowYear - setYear);
  return n > 11 ? 'AL' : (String(n) as StudentGrade);
}

/** The calendar year in Sri Lanka (the school year starts in January). */
export function sriLankaYear(now = new Date()): number {
  return Number(now.toLocaleDateString('en-CA', { timeZone: 'Asia/Colombo' }).slice(0, 4));
}

/** The English language subject is for every medium; everything else matches the student's medium. */
export const isEnglishLanguageSubject = (subject: string | null | undefined) => /^\s*english\b/i.test(subject ?? '');

export const GENDERS = ['MALE', 'FEMALE'] as const;
export type Gender = (typeof GENDERS)[number];
export const GENDER_LABEL: Record<Gender, string> = { MALE: 'Male', FEMALE: 'Female' };

/** The 25 districts of Sri Lanka, for postal addresses. */
export const DISTRICTS = [
  'Ampara', 'Anuradhapura', 'Badulla', 'Batticaloa', 'Colombo', 'Galle', 'Gampaha', 'Hambantota', 'Jaffna',
  'Kalutara', 'Kandy', 'Kegalle', 'Kilinochchi', 'Kurunegala', 'Mannar', 'Matale', 'Matara', 'Monaragala',
  'Mullaitivu', 'Nuwara Eliya', 'Polonnaruwa', 'Puttalam', 'Ratnapura', 'Trincomalee', 'Vavuniya',
] as const;
export type District = (typeof DISTRICTS)[number];

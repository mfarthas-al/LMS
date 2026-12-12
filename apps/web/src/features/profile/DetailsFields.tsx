'use client';

import {
  GENDER_LABEL,
  GENDERS,
  MEDIUM_LABEL,
  MEDIUMS,
  STREAM_LABEL,
  STREAMS,
  STUDENT_GRADE_LABEL,
  STUDENT_GRADES,
  type Gender,
  type Medium,
  type Stream,
  type StudentGrade,
} from '@lms/shared';
import { Phone } from 'lucide-react';
import { Dropdown } from '@/components/Dropdown';
import { Field } from '@/components/ui';
import type { FieldErrors } from '@/lib/forms';

export interface DetailsValue {
  phone: string;
  gender: Gender | '';
  grade: StudentGrade | '';
  stream: Stream | '';
  medium: Medium | '';
}

/** Shown under each grade in the list, so students know what they'll see. */
const GRADE_NOTE: Partial<Record<StudentGrade, string>> = {
  '10': 'O/L subjects',
  '11': 'O/L subjects',
  AL: 'Choose your stream next',
};

export const emptyDetails: DetailsValue = { phone: '', gender: '', grade: '', stream: '', medium: '' };

/** What to send: blanks become undefined, stream only for A/L. */
export function detailsPayload(v: DetailsValue, student: boolean) {
  return {
    phone: v.phone,
    gender: v.gender || undefined,
    ...(student
      ? { grade: v.grade || undefined, stream: v.grade === 'AL' ? v.stream || undefined : undefined, medium: v.medium || undefined }
      : {}),
  };
}

/** Empty choices, flagged together with the other field errors (not only once everything else is valid). */
export function missingDetails(v: DetailsValue, student: boolean): FieldErrors {
  const e: FieldErrors = {};
  if (!v.gender) e.gender = 'Choose male or female';
  if (student && !v.grade) e.grade = 'Choose your grade';
  if (student && !v.medium) e.medium = 'Choose your medium';
  if (student && v.grade === 'AL' && !v.stream) e.stream = 'Choose your A/L stream';
  return e;
}

/**
 * Phone and gender for everyone; grade (1-11 or A/L), A/L stream and medium for students.
 * Used on sign-up, "Complete your profile" and the profile page.
 */
export function DetailsFields({
  value,
  onChange,
  errors,
  student,
}: {
  value: DetailsValue;
  onChange: (v: DetailsValue) => void;
  errors: FieldErrors;
  student: boolean;
}) {
  const set = <K extends keyof DetailsValue>(k: K, v: DetailsValue[K]) => onChange({ ...value, [k]: v });
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Mobile number"
          type="tel"
          icon={Phone}
          autoComplete="tel"
          inputMode="tel"
          placeholder="07X XXX XXXX"
          value={value.phone}
          onChange={(e) => set('phone', e.target.value)}
          error={errors.phone}
          required
        />
        <Dropdown
          label="Gender"
          value={value.gender}
          onChange={(v) => set('gender', v)}
          options={GENDERS.map((g) => ({ value: g, label: GENDER_LABEL[g] }))}
          placeholder="Choose"
          error={errors.gender}
        />
      </div>
      {student && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Dropdown
              label="Grade"
              value={value.grade}
              onChange={(g) => onChange({ ...value, grade: g, stream: g === 'AL' ? value.stream : '' })}
              options={STUDENT_GRADES.map((g) => ({ value: g, label: STUDENT_GRADE_LABEL[g], description: GRADE_NOTE[g] }))}
              placeholder="Choose"
              error={errors.grade}
            />
            <Dropdown
              label="Medium"
              value={value.medium}
              onChange={(m) => set('medium', m)}
              options={MEDIUMS.map((m) => ({ value: m, label: MEDIUM_LABEL[m] }))}
              placeholder="Choose"
              error={errors.medium}
            />
          </div>
          {value.grade === 'AL' && (
            <Dropdown
              label="A/L stream"
              value={value.stream}
              onChange={(st) => set('stream', st)}
              options={STREAMS.map((st) => ({ value: st, label: STREAM_LABEL[st] }))}
              placeholder="Choose your stream"
              error={errors.stream}
            />
          )}
        </>
      )}
    </>
  );
}

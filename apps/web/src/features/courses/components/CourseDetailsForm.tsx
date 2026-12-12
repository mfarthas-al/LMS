'use client';

import {
  courseCreateSchema,
  MEDIUM_LABEL,
  MEDIUMS,
  type CourseCreateInput,
  type ManagedCourse,
  type Medium,
  isExamLevel,
  LEVEL_LABEL,
  LEVELS,
  STREAM_LABEL,
  STREAMS,
  subjectName,
  type Level,
  type Stream,
} from '@lms/shared';
import { useState, type FormEvent } from 'react';
import { Dropdown } from '@/components/Dropdown';
import { Alert, Button, Field, TextArea } from '@/components/ui';
import { apiErrors, validate, type FieldErrors } from '@/lib/forms';

/** Rupees as typed ("2500", "2,500.50") → cents, or NaN. */
export function toCents(value: string): number {
  const n = Number(value.replace(/,/g, '').trim());
  return value.trim() === '' || !Number.isFinite(n) ? Number.NaN : Math.round(n * 100);
}

export type TeacherOption = { id: string; name: string; role: string };

/**
 * A subject: level, stream, exam year, subject, medium and the "buy all units" discount.
 * There is no title box: the name is built from those fields. Prices live on the units.
 * Used for "New subject" and "Edit details".
 * Pass `teachers` (admins) to also choose which teacher the course belongs to.
 */
export function CourseDetailsForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
  teachers,
}: {
  initial?: ManagedCourse;
  submitLabel: string;
  onSubmit: (input: CourseCreateInput) => Promise<void>;
  onCancel?: () => void;
  teachers?: TeacherOption[] | null;
}) {
  const [teacherId, setTeacherId] = useState(initial?.teacher.id ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [grade, setGrade] = useState(initial?.grade ?? '');
  const [subject, setSubject] = useState(initial?.subject ?? '');
  const [medium, setMedium] = useState<Medium | ''>(initial?.medium ?? '');
  const [level, setLevel] = useState<Level | ''>(initial?.level ?? '');
  const [stream, setStream] = useState<Stream | ''>(initial?.stream ?? '');
  const [discount, setDiscount] = useState(initial ? String(initial.discountPercent) : '0');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFormError('');
    const { data, errors } = validate(courseCreateSchema, {
      description,
      grade: isExamLevel(level || null) ? grade : '',
      subject,
      medium: medium || undefined,
      level: level || undefined,
      stream: level === 'AL' ? stream || null : null,
      discountPercent: discount.trim() === '' ? Number.NaN : Number(discount.trim()),
      ...(teachers ? { teacherId: teacherId || undefined } : {}),
    });
    if (teachers && !teacherId) errors.teacherId = 'Choose the teacher this subject belongs to';
    setErrors(errors);
    if (!data || errors.teacherId) return;
    setLoading(true);
    try {
      await onSubmit(data);
    } catch (err) {
      const { message, fields } = apiErrors(err);
      setFormError(message);
      setErrors(fields);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Alert>{formError}</Alert>
      {teachers !== undefined && (
        <div className="space-y-1.5">
          <Dropdown
            label="Teacher"
            value={teacherId}
            onChange={setTeacherId}
            disabled={!teachers}
            placeholder={teachers ? 'Choose a teacher…' : 'Loading teachers…'}
            options={[
              // Keep the current owner selectable even if their account isn't in the list.
              ...(initial && !teachers?.some((t) => t.id === initial.teacher.id)
                ? [{ value: initial.teacher.id, label: initial.teacher.name }]
                : []),
              ...(teachers ?? []).map((t) => ({ value: t.id, label: t.name, description: t.role === 'ADMIN' ? 'Admin' : undefined })),
            ]}
          />
          {errors.teacherId ? (
            <p className="text-sm text-red-600">{errors.teacherId}</p>
          ) : (
            <p className="text-sm text-slate-500">The subject appears under this teacher’s name. You can change it later.</p>
          )}
        </div>
      )}
      <TextArea
        label="Description"
        hint="What students will learn in this subject, who it's for, class schedule."
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        error={errors.description}
        rows={4}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Dropdown
          label="Grade / level"
          value={level}
          onChange={setLevel}
          options={LEVELS.map((l) => ({
            value: l,
            label: LEVEL_LABEL[l],
            description: l === 'OL' ? 'Grades 10–11' : l === 'AL' ? 'Grades 12–13' : undefined,
          }))}
          error={errors.level}
        />
        {level === 'AL' && (
          <Dropdown<Stream | ''>
            label="A/L stream"
            value={stream}
            onChange={setStream}
            options={[{ value: '', label: 'Not set (common subject)' }, ...STREAMS.map((st) => ({ value: st, label: STREAM_LABEL[st] }))]}
          />
        )}
        {(level === '' || isExamLevel(level)) && (
          <Field
            label="Exam year / batch"
            placeholder="e.g. 2027"
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
            error={errors.grade}
            required
          />
        )}
        <Field
          label="Subject"
          placeholder="e.g. ICT"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          error={errors.subject}
          required
        />
        <Dropdown
          label="Medium"
          value={medium}
          onChange={setMedium}
          options={MEDIUMS.map((m) => ({ value: m, label: MEDIUM_LABEL[m] }))}
          error={errors.medium}
        />
      </div>
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Students will see this name</p>
        <p className="mt-0.5 text-[15px] font-semibold text-slate-900">
          {subject.trim() && level && grade.trim() && medium
            ? subjectName({ subject, level, grade, medium })
            : 'Fill in level, exam year, subject and medium'}
        </p>
      </div>
      <Field
        label="“Buy all units” discount (%)"
        inputMode="numeric"
        placeholder="e.g. 10"
        hint="Taken off when a student buys every unit together. Use 0 for no discount. Set each unit’s price when you add it."
        value={discount}
        onChange={(e) => setDiscount(e.target.value)}
        error={errors.discountPercent}
        className="sm:max-w-xs"
        required
      />
      <div className="flex gap-2 pt-2">
        <Button type="submit" loading={loading}>
          {submitLabel}
        </Button>
        {onCancel && (
          <Button type="button" variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}

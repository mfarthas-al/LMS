'use client';

import { DEFAULT_TEACHER_SHARE, PAYOUT_METHOD_LABEL, PAYOUT_METHODS, type PayoutMethod, type PayoutRow } from '@lms/shared';
import { useState, type FormEvent } from 'react';
import { Dropdown } from '@/components/Dropdown';
import { Alert, Button, Field, TextArea } from '@/components/ui';
import { financeApi } from '@/lib/api';
import { apiErrors, type FieldErrors } from '@/lib/forms';
import { AmountField, Dialog, rs, today } from './shared';

export type TeacherOption = { id: string; name: string; dueCents?: number };

/** Record money sent to a teacher. Saved entries can't be edited, only corrected. */
export function PayoutDialog({
  teachers,
  teacherId: initialTeacher,
  onClose,
  onSaved,
}: {
  teachers: TeacherOption[];
  teacherId?: string;
  onClose: () => void;
  onSaved: (row: PayoutRow) => void;
}) {
  const [teacherId, setTeacherId] = useState(initialTeacher ?? '');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PayoutMethod>('BANK_TRANSFER');
  const [reference, setReference] = useState('');
  const [paidOn, setPaidOn] = useState(today());
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const due = teachers.find((t) => t.id === teacherId)?.dueCents;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    setMessage('');
    try {
      onSaved(await financeApi.recordPayout({ teacherId, amount, method, reference: reference || undefined, paidOn, note: note || undefined }));
    } catch (err) {
      const { message: m, fields } = apiErrors(err);
      setErrors(fields);
      setMessage(Object.keys(fields).length ? '' : m);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog title="Record a payout" description="Money you sent to a teacher. It can’t be edited later, only corrected." onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Alert>{message}</Alert>
        <Dropdown
          label="Teacher"
          value={teacherId}
          onChange={setTeacherId}
          options={teachers.map((t) => ({ value: t.id, label: t.name }))}
          placeholder="Choose a teacher"
          error={errors.teacherId}
          hint={due !== undefined ? `Due now: ${rs(due)}` : undefined}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <AmountField label="Amount (Rs.)" value={amount} onChange={setAmount} error={errors.amount} />
          <Field label="Paid on" type="date" max={today()} value={paidOn} onChange={(e) => setPaidOn(e.target.value)} error={errors.paidOn} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Dropdown
            label="Method"
            value={method}
            onChange={setMethod}
            options={PAYOUT_METHODS.map((m) => ({ value: m, label: PAYOUT_METHOD_LABEL[m] }))}
          />
          <Field label="Reference (optional)" value={reference} maxLength={120} onChange={(e) => setReference(e.target.value)} error={errors.reference} />
        </div>
        <TextArea label="Note (optional)" value={note} maxLength={500} rows={2} onChange={(e) => setNote(e.target.value)} error={errors.note} />
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Save payout
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/** A correcting entry for a past payout: negative takes money back, positive adds to it. */
export function AdjustmentDialog({ payout, onClose, onSaved }: { payout: PayoutRow; onClose: () => void; onSaved: (row: PayoutRow) => void }) {
  const [amount, setAmount] = useState('');
  const [paidOn, setPaidOn] = useState(today());
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    setMessage('');
    try {
      onSaved(await financeApi.adjustPayout({ teacherId: payout.teacher.id, adjustsId: payout.id, amount, paidOn, note }));
    } catch (err) {
      const { message: m, fields } = apiErrors(err);
      setErrors(fields);
      setMessage(Object.keys(fields).length ? '' : m);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      title="Correct a payout"
      description={`${payout.teacher.name}: ${rs(payout.amountCents)} on ${payout.paidOn}. The original stays; this adds a correcting entry.`}
      onClose={onClose}
    >
      <form onSubmit={submit} className="space-y-4">
        <Alert>{message}</Alert>
        <div className="grid gap-4 sm:grid-cols-2">
          <AmountField
            label="Correction (Rs.)"
            allowNegative
            value={amount}
            onChange={setAmount}
            error={errors.amount}
            hint="Negative if too much was recorded"
          />
          <Field label="Date" type="date" max={today()} value={paidOn} onChange={(e) => setPaidOn(e.target.value)} error={errors.paidOn} />
        </div>
        <TextArea label="Reason" value={note} maxLength={500} rows={2} onChange={(e) => setNote(e.target.value)} error={errors.note} />
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Save correction
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/** Set a teacher's share, or a subject's own share; empty = use the default. */
export function ShareDialog({
  title,
  description,
  current,
  defaultLabel,
  onSave,
  onClose,
}: {
  title: string;
  description: string;
  current: number | null;
  defaultLabel: string;
  onSave: (pct: number | null) => Promise<void>;
  onClose: () => void;
}) {
  const [value, setValue] = useState(current === null ? '' : String(current));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const text = value.trim();
    const pct = text === '' ? null : Number(text);
    if (pct !== null && (!Number.isInteger(pct) || pct < 0 || pct > 100)) {
      setError('Enter a whole number from 0 to 100, or leave it empty');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave(pct);
    } catch (err) {
      setError(apiErrors(err).message);
      setSaving(false);
    }
  }

  return (
    <Dialog title={title} description={description} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field
          label="Teacher’s share (%)"
          inputMode="numeric"
          placeholder={defaultLabel}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          error={error}
          hint={`Leave empty to use ${defaultLabel}. Applies to payments approved from now on; past payments keep their share.`}
        />
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Save share
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export const DEFAULT_SHARE_LABEL = `the default (${DEFAULT_TEACHER_SHARE}%)`;

'use client';

import { bankDetailsSchema } from '@lms/shared';
import { useEffect, useState, type FormEvent } from 'react';
import { Alert, Button, Field, Spinner, TextArea } from '@/components/ui';
import { enrollApi } from '@/lib/api';
import { apiErrors, validate, type FieldErrors } from '@/lib/forms';

/** Bank account shown to students on the "Pay by bank slip" page. */
export default function Page() {
  const [loaded, setLoaded] = useState(false);
  const [values, setValues] = useState({ bankName: '', branch: '', accountName: '', accountNumber: '', instructions: '' });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    enrollApi.bankDetails().then(
      (b) => {
        if (b) setValues({ ...b, instructions: b.instructions ?? '' });
        setLoaded(true);
      },
      (err) => {
        setMessage({ kind: 'error', text: apiErrors(err).message });
        setLoaded(true);
      },
    );
  }, []);

  const set = (k: keyof typeof values) => (e: { target: { value: string } }) => setValues((v) => ({ ...v, [k]: e.target.value }));

  async function save(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    const { data, errors } = validate(bankDetailsSchema, values);
    setErrors(errors);
    if (!data) return;
    setSaving(true);
    try {
      await enrollApi.admin.setBankDetails(data);
      setMessage({ kind: 'success', text: 'Saved. Students now see these details when paying.' });
    } catch (err) {
      const { message, fields } = apiErrors(err);
      setMessage({ kind: 'error', text: message });
      setErrors(fields);
    } finally {
      setSaving(false);
    }
  }

  if (!loaded) return <Spinner />;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-slate-600">The bank account students deposit course fees into.</p>
      </div>
      <form onSubmit={save} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6" noValidate>
        {message && <Alert kind={message.kind}>{message.text}</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Bank" placeholder="e.g. Bank of Ceylon" value={values.bankName} onChange={set('bankName')} error={errors.bankName} />
          <Field label="Branch" value={values.branch} onChange={set('branch')} error={errors.branch} />
          <Field label="Account name" value={values.accountName} onChange={set('accountName')} error={errors.accountName} />
          <Field label="Account number" value={values.accountNumber} onChange={set('accountNumber')} error={errors.accountNumber} />
        </div>
        <TextArea
          label="Instructions (optional)"
          hint="e.g. Write your name and phone number on the slip."
          value={values.instructions}
          onChange={set('instructions')}
          error={errors.instructions}
          rows={3}
        />
        <Button type="submit" loading={saving}>
          Save bank details
        </Button>
      </form>
    </div>
  );
}

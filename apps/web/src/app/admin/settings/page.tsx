'use client';

import { bankDetailsSchema } from '@lms/shared';
import { Landmark } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Alert, Button, Field, PageHeader, Skeleton, TextArea } from '@/components/ui';
import { enrollApi } from '@/lib/api';
import { apiErrors, validate, type FieldErrors } from '@/lib/forms';

/** Bank account shown to students on the "Pay by bank slip" page. */
export default function Page() {
  const [loaded, setLoaded] = useState(false);
  const [values, setValues] = useState({
    bankName: '',
    branch: '',
    accountName: '',
    accountNumber: '',
    instructions: '',
  });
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

  const set = (k: keyof typeof values) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [k]: e.target.value }));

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

  if (!loaded) {
    return (
      <div className="mx-auto max-w-3xl space-y-6" role="status" aria-label="Loading">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Settings" description="Platform settings for payments and enrolment." />
      <form
        onSubmit={save}
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card"
        noValidate
      >
        <div className="flex items-start gap-3 border-b border-slate-200/70 px-6 py-5 sm:px-7">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
            <Landmark className="h-4 w-4" aria-hidden />
          </span>
          <div>
            <h2 className="text-[15px] font-semibold">Bank account</h2>
            <p className="mt-0.5 text-sm text-slate-500">
              Students see these details on the “Pay by bank slip” page.
            </p>
          </div>
        </div>
        <div className="space-y-5 p-6 sm:p-7">
          {message && <Alert kind={message.kind}>{message.text}</Alert>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Bank"
              placeholder="e.g. Bank of Ceylon"
              value={values.bankName}
              onChange={set('bankName')}
              error={errors.bankName}
            />
            <Field
              label="Branch"
              value={values.branch}
              onChange={set('branch')}
              error={errors.branch}
            />
            <Field
              label="Account name"
              value={values.accountName}
              onChange={set('accountName')}
              error={errors.accountName}
            />
            <Field
              label="Account number"
              value={values.accountNumber}
              onChange={set('accountNumber')}
              error={errors.accountNumber}
            />
          </div>
          <TextArea
            label="Instructions (optional)"
            hint="e.g. Write your name and phone number on the slip."
            value={values.instructions}
            onChange={set('instructions')}
            error={errors.instructions}
            rows={3}
          />
        </div>
        <div className="flex justify-end border-t border-slate-200/70 bg-slate-50/60 px-6 py-4 sm:px-7">
          <Button type="submit" loading={saving}>
            Save bank details
          </Button>
        </div>
      </form>
    </div>
  );
}

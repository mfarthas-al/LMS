'use client';

import {
  formatLkr,
  SLIP_IMAGE_MAX_BYTES,
  SLIP_MIME_TYPES,
  SLIP_PDF_MAX_BYTES,
  slipUploadSchema,
  type BankDetails,
  type CatalogCourseDetail,
} from '@lms/shared';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { Alert, Button, Field, Spinner } from '@/components/ui';
import { enrollApi } from '@/lib/api';
import { compressImage } from '@/lib/compress-image';
import { apiErrors, validate, type FieldErrors } from '@/lib/forms';

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Pay by bank deposit / transfer: show the account, then upload the slip for an admin to check. */
export default function Page() {
  const { courseId } = useParams<{ courseId: string }>();
  const router = useRouter();
  const [course, setCourse] = useState<CatalogCourseDetail | null>(null);
  const [bank, setBank] = useState<BankDetails | null | undefined>(undefined);
  const [loadError, setLoadError] = useState('');

  const [reference, setReference] = useState('');
  const [amount, setAmount] = useState('');
  const [paidAt, setPaidAt] = useState(today());
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    Promise.all([enrollApi.course(courseId), enrollApi.bankDetails()]).then(
      ([c, b]) => {
        setCourse(c);
        setBank(b);
        setAmount(String(c.priceCents / 100));
      },
      (err) => setLoadError(apiErrors(err).message),
    );
  }, [courseId]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFormError('');
    const { data, errors } = validate(slipUploadSchema, { courseId, reference, amount, paidAt });
    if (!file) errors.slip = 'Attach a photo or PDF of your slip';
    else if (!(SLIP_MIME_TYPES as readonly string[]).includes(file.type)) errors.slip = 'Upload a JPG, PNG or PDF';
    else if (file.type === 'application/pdf' && file.size > SLIP_PDF_MAX_BYTES)
      errors.slip = `PDFs must be ${SLIP_PDF_MAX_BYTES / 1024 / 1024} MB or smaller. Upload a photo or screenshot instead.`;
    setErrors(errors);
    if (!data || !file || Object.values(errors).some(Boolean)) return;

    setLoading(true);
    // Photos are shrunk (and stripped of hidden metadata) before they leave the device.
    const upload = file.type.startsWith('image/') ? await compressImage(file) : file;
    if (upload.type.startsWith('image/') && upload.size > SLIP_IMAGE_MAX_BYTES) {
      setErrors({ slip: `This photo is too large (max ${SLIP_IMAGE_MAX_BYTES / 1024 / 1024} MB). Take a new photo.` });
      setLoading(false);
      return;
    }

    const form = new FormData();
    form.set('courseId', courseId);
    form.set('reference', reference);
    form.set('amount', amount);
    form.set('paidAt', paidAt);
    form.set('slip', upload);
    try {
      await enrollApi.submitSlip(form);
      router.replace('/student/payments?submitted=1');
    } catch (err) {
      const { message, fields } = apiErrors(err);
      setFormError(message);
      setErrors(fields);
      setLoading(false);
    }
  }

  if (loadError) return <Alert>{loadError}</Alert>;
  if (!course || bank === undefined) return <Spinner />;

  const blocked =
    course.viewer.status === 'enrolled'
      ? 'You’re already enrolled in this course.'
      : course.viewer.status === 'pending'
        ? 'Your slip for this course is already waiting for review.'
        : course.priceCents === 0
          ? 'This course is free — enroll from the course page.'
          : null;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href={`/student/courses/${course.id}`} className="text-sm font-medium text-indigo-600 hover:text-indigo-700">
        ← {course.title}
      </Link>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Pay by bank slip</h1>
        <p className="mt-1 text-sm text-slate-600">
          {course.title} · <span className="font-semibold text-slate-900">{formatLkr(course.priceCents)}</span>
        </p>
      </div>

      {blocked ? (
        <Alert kind="info">{blocked}</Alert>
      ) : (
        <>
          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="font-semibold">1. Pay into this account</h2>
            {bank ? (
              <dl className="mt-4 grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[9rem_1fr]">
                <dt className="text-slate-500">Bank</dt>
                <dd className="font-medium">{bank.bankName}</dd>
                <dt className="text-slate-500">Branch</dt>
                <dd className="font-medium">{bank.branch}</dd>
                <dt className="text-slate-500">Account name</dt>
                <dd className="font-medium">{bank.accountName}</dd>
                <dt className="text-slate-500">Account number</dt>
                <dd className="font-mono text-base font-semibold tracking-wide">{bank.accountNumber}</dd>
                <dt className="text-slate-500">Amount</dt>
                <dd className="font-semibold">{formatLkr(course.priceCents)}</dd>
              </dl>
            ) : (
              <div className="mt-3">
                <Alert kind="info">Bank details haven’t been set up yet. Please contact the institute.</Alert>
              </div>
            )}
            {bank?.instructions && <p className="mt-4 whitespace-pre-line text-sm text-slate-600">{bank.instructions}</p>}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="font-semibold">2. Upload your slip</h2>
            <p className="mt-1 text-sm text-slate-600">An admin checks it and unlocks the course, usually within a day.</p>
            <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
              <Alert>{formError}</Alert>
              <div className="space-y-1.5">
                <label htmlFor="slip" className="block text-sm font-medium text-slate-700">
                  Slip — photo, screenshot or PDF
                </label>
                <p className="text-sm text-slate-500">
                  Photos are shrunk automatically. PDFs up to {SLIP_PDF_MAX_BYTES / 1024 / 1024} MB, without passwords.
                </p>
                <input
                  id="slip"
                  type="file"
                  accept="image/jpeg,image/png,application/pdf"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  aria-invalid={!!errors.slip}
                  className="block w-full text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100"
                />
                {errors.slip && <p className="text-sm text-red-600">{errors.slip}</p>}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Reference / transaction number"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  error={errors.reference}
                  required
                />
                <Field
                  label="Amount paid (LKR)"
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  error={errors.amount}
                  required
                />
              </div>
              <Field
                label="Date paid"
                type="date"
                max={today()}
                value={paidAt}
                onChange={(e) => setPaidAt(e.target.value)}
                error={errors.paidAt}
                className="sm:max-w-xs"
                required
              />
              <Button type="submit" loading={loading} disabled={!bank}>
                Submit slip
              </Button>
            </form>
          </section>
        </>
      )}
    </div>
  );
}

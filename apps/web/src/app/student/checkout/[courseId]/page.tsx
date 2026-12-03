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
import { AlertCircle, ArrowLeft, Check, Copy, FileUp, Landmark, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Alert, Button, Field, PageHeader, Spinner } from '@/components/ui';
import { courseMeta } from '@/features/courses/components/CatalogCard';
import { CourseCover } from '@/features/courses/components/CourseCover';
import { enrollApi } from '@/lib/api';
import { compressImage } from '@/lib/compress-image';
import { apiErrors, validate, type FieldErrors } from '@/lib/forms';
import { cn } from '@/lib/utils';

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
    <>
      <PageHeader
        back={
          <Link
            href={`/student/courses/${course.id}`}
            className="inline-flex max-w-full items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden />
            <span className="truncate">{course.title}</span>
          </Link>
        }
        title="Pay by bank slip"
        description="Deposit or transfer the course fee, then upload your slip. An admin checks it and unlocks the course."
      />

      {blocked ? (
        <div className="max-w-2xl">
          <Alert kind="info">{blocked}</Alert>
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="min-w-0 space-y-6">
            <Step n={1} icon={Landmark} title="Pay into this account">
              {bank ? (
                <dl className="divide-y divide-slate-200/70 rounded-xl border border-slate-200 bg-slate-50/60">
                  <Row label="Bank" value={bank.bankName} />
                  <Row label="Branch" value={bank.branch} />
                  <Row label="Account name" value={bank.accountName} />
                  <Row label="Account number" value={<CopyValue value={bank.accountNumber} />} />
                  <Row label="Amount" value={<span className="font-semibold">{formatLkr(course.priceCents)}</span>} />
                </dl>
              ) : (
                <Alert kind="warning">Bank details haven’t been set up yet. Please contact the institute.</Alert>
              )}
              {bank?.instructions && (
                <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-slate-600">{bank.instructions}</p>
              )}
            </Step>

            <Step n={2} icon={FileUp} title="Upload your slip" description="Usually checked within a day.">
              <form onSubmit={submit} className="space-y-5" noValidate>
                <Alert>{formError}</Alert>
                <div className="space-y-1.5">
                  <label htmlFor="slip" className="block text-sm font-medium text-slate-700">
                    Slip — photo, screenshot or PDF
                  </label>
                  <label
                    htmlFor="slip"
                    className={cn(
                      'flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-7 text-center transition',
                      errors.slip ? 'border-red-300 bg-red-50/40' : 'border-slate-300 bg-slate-50/60 hover:border-brand-400 hover:bg-brand-50/40',
                    )}
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-brand-600 shadow-xs ring-1 ring-slate-200">
                      <FileUp className="h-5 w-5" aria-hidden />
                    </span>
                    {file ? (
                      <span className="max-w-full truncate text-sm font-semibold text-slate-900">{file.name}</span>
                    ) : (
                      <span className="text-sm font-semibold text-slate-900">Choose a file</span>
                    )}
                    <span className="text-xs text-slate-500">
                      JPG or PNG (shrunk automatically) · PDF up to {SLIP_PDF_MAX_BYTES / 1024 / 1024} MB, no password
                    </span>
                  </label>
                  <input
                    id="slip"
                    type="file"
                    accept="image/jpeg,image/png,application/pdf"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    aria-invalid={!!errors.slip}
                    className="sr-only"
                  />
                  {errors.slip && (
                    <p className="flex items-center gap-1.5 text-sm text-red-600">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      {errors.slip}
                    </p>
                  )}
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
                <div className="border-t border-slate-200/70 pt-5">
                  <Button type="submit" size="lg" loading={loading} disabled={!bank} className="w-full sm:w-auto">
                    Submit slip for review
                  </Button>
                </div>
              </form>
            </Step>
          </div>

          {/* Order summary */}
          <aside className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card xl:sticky xl:top-8">
            <CourseCover id={course.id} title={course.title} subject={course.subject} grade={course.grade} className="aspect-[16/8]" />
            <div className="p-5">
              <p className="text-xs font-medium uppercase tracking-[0.06em] text-slate-500">{courseMeta(course) || 'Course'}</p>
              <p className="mt-1 font-semibold leading-snug">{course.title}</p>
              <p className="mt-1 text-sm text-slate-500">by {course.teacher.name}</p>
              <div className="mt-5 flex items-baseline justify-between border-t border-slate-200/70 pt-4">
                <span className="text-sm text-slate-500">Total</span>
                <span className="text-xl font-semibold tracking-tight">{formatLkr(course.priceCents)}</span>
              </div>
              <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-slate-500">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden />
                Your slip is stored privately and only seen by the admins who approve payments.
              </p>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

function Step({
  n,
  icon: Icon,
  title,
  description,
  children,
}: {
  n: number;
  icon: typeof Landmark;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card sm:p-7">
      <div className="mb-5 flex items-center gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-semibold text-white">
          {n}
        </span>
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold">
            {title}
            <Icon className="h-4 w-4 text-slate-400" aria-hidden />
          </h2>
          {description && <p className="text-sm text-slate-500">{description}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <dt className="text-slate-500">{label}</dt>
      <dd className="font-medium text-slate-900 sm:text-right">{value}</dd>
    </div>
  );
}

function CopyValue({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <span className="inline-flex items-center gap-2">
      <span className="font-mono text-[15px] font-semibold tracking-wide">{value}</span>
      <button
        type="button"
        onClick={() => {
          void navigator.clipboard?.writeText(value).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          });
        }}
        className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition hover:bg-white hover:text-slate-700"
        aria-label={copied ? 'Copied' : 'Copy account number'}
      >
        {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
      </button>
    </span>
  );
}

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
import { useParams, useRouter, useSearchParams } from 'next/navigation';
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
  // ?unit=<id> buys one unit; without it the student buys every unit they don't have yet.
  const unitId = useSearchParams().get('unit');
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
        const unit = unitId ? c.units.find((u) => u.id === unitId) : null;
        setAmount(String((unit ? unit.priceCents : c.viewer.buyAllCents) / 100));
      },
      (err) => setLoadError(apiErrors(err).message),
    );
  }, [courseId, unitId]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFormError('');
    const { data, errors } = validate(slipUploadSchema, { courseId, ...(unitId ? { unitId } : {}), reference, amount, paidAt });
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
    if (unitId) form.set('unitId', unitId);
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

  const unit = unitId ? (course.units.find((u) => u.id === unitId) ?? null) : null;
  const owed = unit ? unit.priceCents : course.viewer.buyAllCents;
  const remaining = course.units.filter((u) => u.viewer.status !== 'owned' && u.priceCents > 0);
  const remainingCents = remaining.reduce((n, u) => n + u.priceCents, 0);
  // Warn before sending: a slip for less than the price is rejected.
  const typedCents = Math.round(Number(amount) * 100);
  const amountShort = amount.trim() !== '' && Number.isFinite(typedCents) && typedCents > 0 && typedCents < owed;
  const what = unit ? `Unit ${unit.number} · ${unit.title}` : `All ${remaining.length} unit${remaining.length === 1 ? '' : 's'}`;

  const blocked = unitId
    ? !unit
      ? 'This unit wasn’t found. Go back to the subject and pick a unit.'
      : unit.viewer.status === 'owned'
        ? 'You already have this unit.'
        : unit.viewer.status === 'pending'
          ? 'Your slip for this unit is already waiting for review.'
          : unit.priceCents === 0
            ? 'This unit is free — open it from the subject page.'
            : null
    : course.viewer.status === 'enrolled'
      ? 'You already have every unit of this course.'
      : course.viewer.status === 'pending' || course.units.some((u) => u.viewer.status === 'pending')
        ? 'A slip for this subject is already waiting for review. You can buy the rest once it’s checked.'
        : owed === 0
          ? 'This subject is free — enroll from the subject page.'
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
        description={`Deposit or transfer the fee for ${unit ? `Unit ${unit.number} (“${unit.title}”)` : 'all the units'}, then upload your slip. An admin checks it and unlocks ${unit ? 'the unit' : 'them'}.`}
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
                  <Row label="Amount" value={<span className="font-semibold">{formatLkr(owed)}</span>} />
                </dl>
              ) : (
                <Alert kind="warning">Bank details haven’t been set up yet. Please contact the institute.</Alert>
              )}
              {bank?.instructions && (
                <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-slate-600">{bank.instructions}</p>
              )}
            </Step>

            <Step n={2} icon={FileUp} title="Upload your slip" description="Usually checked within a day.">
              {!bank ? (
                <p className="text-sm text-slate-600">
                  You can upload your slip here once the institute adds its bank details. Nothing has been charged.
                </p>
              ) : (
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
                    hint={amountShort ? `This is less than the ${formatLkr(owed)} due. A slip for less than the full amount is rejected.` : undefined}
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
                  <Button type="submit" size="lg" loading={loading} className="w-full sm:w-auto">
                    Submit slip for review
                  </Button>
                </div>
              </form>
              )}
            </Step>
          </div>

          {/* Order summary */}
          <aside className="overflow-hidden surface xl:sticky xl:top-8">
            <CourseCover id={course.id} title={course.title} subject={course.subject} grade={course.grade} className="aspect-[16/8]" />
            <div className="p-5">
              <p className="text-xs font-medium uppercase tracking-[0.06em] text-slate-500">{courseMeta(course) || 'Subject'}</p>
              <p className="mt-1 font-semibold leading-snug">{course.title}</p>
              <p className="mt-1 text-sm text-slate-500">by {course.teacher.name}</p>
              <div className="mt-5 space-y-2 border-t border-slate-200/70 pt-4 text-sm">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate text-slate-600">{what}</span>
                  <span className={cn('shrink-0', !unit && remainingCents > owed && 'text-slate-400 line-through')}>
                    {formatLkr(unit ? unit.priceCents : remainingCents)}
                  </span>
                </div>
                {!unit && remainingCents > owed && (
                  <div className="flex items-baseline justify-between text-emerald-700">
                    <span>Buy-all discount ({course.discountPercent}%)</span>
                    <span>−{formatLkr(remainingCents - owed)}</span>
                  </div>
                )}
              </div>
              <div className="mt-3 flex items-baseline justify-between border-t border-slate-200/70 pt-4">
                <span className="text-sm text-slate-500">Total</span>
                <span className="text-xl font-semibold tracking-tight">{formatLkr(owed)}</span>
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
    <section className="surface p-6 sm:p-7">
      <div className="mb-5 flex items-center gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-semibold text-white">
          {n}
        </span>
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-brand-600">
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

'use client';

import { registerFormSchema, type SelfRegisterRole } from '@lms/shared';
import { BookOpen, KeyRound, Mail, Presentation, User } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { Alert, Button, buttonClass, Card, Field } from '@/components/ui';
import { DetailsFields, detailsPayload, emptyDetails, missingDetails, type DetailsValue } from '@/features/profile/DetailsFields';
import { authApi } from '@/lib/api';
import { nextStepFor } from '@/lib/auth';
import { apiErrors, useLiveErrors, validate } from '@/lib/forms';
import { cn } from '@/lib/utils';

const ROLE_OPTIONS: { value: SelfRegisterRole; title: string; text: string; icon: typeof BookOpen }[] = [
  { value: 'STUDENT', title: 'Student', text: 'Join subjects and learn', icon: BookOpen },
  { value: 'TEACHER', title: 'Teacher', text: 'Publish subjects (after approval)', icon: Presentation },
];

/** Where to go after sign-up, e.g. back to the subject a visitor was looking at (checked by nextStepFor). */
function wantedNext(): string | null {
  return new URLSearchParams(window.location.search).get('next');
}

export default function Page() {
  const router = useRouter();
  const { user, setUser } = useAuth();
  const [role, setRole] = useState<SelfRegisterRole>('STUDENT');
  // "Teach with us" links here with ?role=teacher.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('role') === 'teacher') setRole('TEACHER');
  }, []);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [details, setDetails] = useState<DetailsValue>(emptyDetails);
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);
  const [pending, setPending] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);

  // Already signed in when opening the page: skip the form. (While submitting, onSubmit navigates.)
  useEffect(() => {
    if (user && !loading) router.replace(nextStepFor(user, wantedNext()));
  }, [user, loading, router]);

  const isStudent = role === 'STUDENT';
  const input = { name, email, password, role, acceptTerms, ...detailsPayload(details, isStudent) };
  // Errors show after the first try, then update as the user types and disappear once a field is right.
  const { errors, checkNow, setServerErrors } = useLiveErrors({ name, email, password, role, acceptTerms, ...details }, () => ({
    ...missingDetails(details, isStudent),
    ...validate(registerFormSchema, input).errors,
    // The schema only checks this once the other fields are valid; show it with the rest.
    ...(acceptTerms ? {} : { acceptTerms: 'Tick the box to agree to the terms and privacy policy' }),
  }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError('');
    const problems = checkNow();
    const { data } = validate(registerFormSchema, input);
    if (!data || Object.keys(problems).length) return;
    setLoading(true);
    try {
      const res = await authApi.register(data);
      if (res.pendingApproval) {
        setPending(true);
        return;
      }
      setUser(res.user);
      router.replace(nextStepFor(res.user, wantedNext()));
    } catch (err) {
      const { message, fields } = apiErrors(err);
      setFormError(message);
      setServerErrors(fields);
      setLoading(false);
    }
  }

  if (pending) {
    return (
      <Card>
        <h1 className="text-[2rem] leading-tight tracking-[-0.035em]">Thanks for signing up</h1>
        <p className="mt-3 text-slate-600">
          Teacher accounts are checked by our team before they go live. We’ll switch yours on soon, then you can sign in
          with <span className="font-medium text-slate-900">{email}</span>.
        </p>
        <Link href="/login" className={buttonClass('primary', 'md', 'mt-6')}>
          Go to sign in
        </Link>
      </Card>
    );
  }

  return (
    <Card>
      <h1 className="text-[2rem] leading-tight tracking-[-0.035em]">Create your account</h1>
      <p className="mt-1 text-sm text-slate-600">Start learning or teaching in a minute.</p>

      <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
        <Alert>{formError}</Alert>

        <fieldset>
          <legend className="mb-1.5 block text-sm font-medium text-slate-700">I am a</legend>
          <div className="grid grid-cols-2 gap-3">
            {ROLE_OPTIONS.map((opt) => (
              <label
                key={opt.value}
                className={cn(
                  'relative cursor-pointer rounded-xl border p-3.5 transition focus-within:ring-2 focus-within:ring-brand-500/30',
                  role === opt.value
                    ? 'border-brand-600 bg-brand-50/70 ring-1 ring-brand-600'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60',
                )}
              >
                <input
                  type="radio"
                  name="role"
                  value={opt.value}
                  checked={role === opt.value}
                  onChange={() => setRole(opt.value)}
                  className="sr-only"
                />
                <opt.icon className={cn('mb-2 h-5 w-5', role === opt.value ? 'text-brand-600' : 'text-slate-400')} aria-hidden />
                <span className="block text-sm font-semibold text-slate-900">{opt.title}</span>
                <span className="mt-0.5 block text-xs text-slate-500">{opt.text}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <Field
          label="Full name"
          icon={User}
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
          required
        />
        <Field
          label="Email"
          type="email"
          icon={Mail}
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
          required
        />
        <Field
          label="Password"
          type="password"
          icon={KeyRound}
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          hint="At least 8 characters, with a letter and a number."
          required
        />
        <DetailsFields value={details} onChange={setDetails} errors={errors} student={role === 'STUDENT'} />
        <div>
          <label className="flex items-start gap-3 text-sm leading-relaxed text-slate-700">
            <input
              type="checkbox"
              checked={acceptTerms}
              onChange={(e) => setAcceptTerms(e.target.checked)}
              aria-invalid={!!errors.acceptTerms}
              aria-describedby={errors.acceptTerms ? 'accept-terms-error' : undefined}
              className="mt-0.5 h-5 w-5 shrink-0 rounded border-slate-300 accent-brand-600"
            />
            <span>
              I agree to the{' '}
              <Link href="/terms" target="_blank" className="font-medium text-brand-600 underline underline-offset-2">
                terms of use
              </Link>{' '}
              and{' '}
              <Link href="/privacy" target="_blank" className="font-medium text-brand-600 underline underline-offset-2">
                privacy policy
              </Link>
              . If I’m under 18, my parent or guardian agrees too.
            </span>
          </label>
          {errors.acceptTerms && (
            <p id="accept-terms-error" className="mt-1.5 text-sm text-red-600">
              {errors.acceptTerms}
            </p>
          )}
        </div>
        <Button type="submit" variant="accent" size="lg" loading={loading} className="w-full">
          Create account
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600">
        Already have an account?{' '}
        <Link href="/login" className="font-medium text-brand-600 hover:text-brand-700">
          Sign in
        </Link>
      </p>
    </Card>
  );
}

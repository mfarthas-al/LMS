'use client';

import { staffDetailsSchema, studentDetailsSchema } from '@lms/shared';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { Alert, Button, Card, Spinner } from '@/components/ui';
import { DetailsFields, detailsPayload, emptyDetails, missingDetails, type DetailsValue } from '@/features/profile/DetailsFields';
import { authApi } from '@/lib/api';
import { nextStepFor } from '@/lib/auth';
import { apiErrors, useLiveErrors, validate } from '@/lib/forms';

/**
 * Asked once for accounts missing phone, gender (and for students grade, stream, medium): Google
 * sign-ups, accounts made before these were asked, and students who just moved up to A/L.
 */
export default function Page() {
  const router = useRouter();
  const { user, setUser, logout } = useAuth();
  const [details, setDetails] = useState<DetailsValue | null>(null);
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);
  const student = user?.role === 'STUDENT';
  const schema = student ? studentDetailsSchema : staffDetailsSchema;
  const current = details ?? emptyDetails;
  const { errors, checkNow, setServerErrors } = useLiveErrors({ ...current }, () => ({
    ...missingDetails(current, student),
    ...validate(schema, detailsPayload(current, student)).errors,
  }));

  useEffect(() => {
    if (user === null) router.replace('/login?next=/complete-profile');
    if (!user) return;
    if (!user.needsDetails) {
      router.replace(nextStepFor(user, new URLSearchParams(window.location.search).get('next')));
      return;
    }
    // Start from what's already saved, so only the missing parts need filling in.
    authApi.profile().then(
      (p) =>
        setDetails({
          phone: p.phone ? `0${p.phone.slice(3)}` : '',
          gender: p.gender ?? '',
          grade: p.grade ?? '',
          stream: p.stream ?? '',
          medium: p.medium ?? '',
        }),
      () => setDetails(emptyDetails),
    );
  }, [user, router]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!details) return;
    setFormError('');
    if (Object.keys(checkNow()).length) return;
    setLoading(true);
    try {
      const updated = await authApi.completeDetails(detailsPayload(details, student) as never);
      setUser(updated);
      router.replace(nextStepFor(updated, new URLSearchParams(window.location.search).get('next')));
    } catch (err) {
      const { message, fields } = apiErrors(err);
      setFormError(message);
      setServerErrors(fields);
      setLoading(false);
    }
  }

  if (!user || !details) return <Spinner />;
  const movedToAL = student && details.grade === 'AL' && !details.stream && !!details.medium;

  return (
    <Card>
      <h1 className="text-[2rem] leading-tight tracking-[-0.035em]">{movedToAL ? 'Welcome to A/L' : 'Complete your profile'}</h1>
      <p className="mt-1 text-sm text-slate-600">
        {movedToAL
          ? 'You’ve moved up to A/L. Choose your stream so we can show you the right subjects.'
          : student
            ? 'Tell us your grade and medium so we show you the right subjects and news. You can change these later in your profile.'
            : 'Add your mobile number so the institute can reach you.'}
      </p>
      <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
        <Alert>{formError}</Alert>
        <DetailsFields value={details} onChange={setDetails} errors={errors} student={student} />
        <Button type="submit" variant="accent" size="lg" loading={loading} className="w-full">
          Continue
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-600">
        Not you?{' '}
        <button type="button" onClick={() => void logout()} className="font-medium text-brand-600 hover:text-brand-700">
          Sign out
        </button>
      </p>
    </Card>
  );
}

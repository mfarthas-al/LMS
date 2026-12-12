'use client';

import {
  addressSchema,
  DISTRICTS,
  profileUpdateSchema,
  type District,
  type UserProfile,
} from '@lms/shared';
import { Check, MapPin, Pencil, Trash2, UserRound } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { Dropdown } from '@/components/Dropdown';
import { Alert, Button, Field, SectionHeader, Skeleton } from '@/components/ui';
import { authApi } from '@/lib/api';
import { apiErrors, useLiveErrors, validate } from '@/lib/forms';
import { DetailsFields, detailsPayload, missingDetails, type DetailsValue } from './DetailsFields';

/** "+94771234567" → "0771234567" for the input. */
const localPhone = (p: string | null) => (p ? `0${p.slice(3)}` : '');

/**
 * Profile page body: name and details (phone, gender, grade, stream, medium), and for students the
 * postal address used for printed handouts (anchor #address, linked from the handout button).
 */
export function ProfileForms() {
  const { user, setUser } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    authApi.profile().then(setProfile, (err) => setError(apiErrors(err).message));
  }, []);

  // Coming from "I need the handout": scroll to the address once it's on the page.
  useEffect(() => {
    if (profile && window.location.hash === '#address') document.getElementById('address')?.scrollIntoView({ behavior: 'smooth' });
  }, [profile]);

  if (error) return <Alert>{error}</Alert>;
  if (!profile || !user) return <Skeleton className="h-72 rounded-3xl" />;
  const student = profile.role === 'STUDENT';

  return (
    <>
      <DetailsForm
        profile={profile}
        onSaved={(p) => {
          setProfile(p);
          if (p.name !== user.name) setUser({ ...user, name: p.name });
        }}
      />
      {student && <AddressForm profile={profile} onSaved={setProfile} />}
    </>
  );
}

function DetailsForm({ profile, onSaved }: { profile: UserProfile; onSaved: (p: UserProfile) => void }) {
  const student = profile.role === 'STUDENT';
  const [name, setName] = useState(profile.name);
  const [details, setDetails] = useState<DetailsValue>({
    phone: localPhone(profile.phone),
    gender: profile.gender ?? '',
    grade: profile.grade ?? '',
    stream: profile.stream ?? '',
    medium: profile.medium ?? '',
  });
  const [formError, setFormError] = useState('');
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);
  const payload = { name, ...detailsPayload(details, student), ...(student && details.grade !== 'AL' ? { stream: null } : {}) };
  const { errors, checkNow, setServerErrors } = useLiveErrors({ name, ...details }, () => ({
    ...missingDetails(details, student),
    ...validate(profileUpdateSchema, payload).errors,
  }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFormError('');
    setSaved(false);
    if (Object.keys(checkNow()).length) return;
    setLoading(true);
    try {
      onSaved(await authApi.updateProfile(payload));
      setSaved(true);
    } catch (err) {
      const { message, fields } = apiErrors(err);
      setFormError(message);
      setServerErrors(fields);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="surface p-6 sm:p-8">
      <SectionHeader
        title="Personal details"
        description={student ? 'Your grade and medium decide which subjects and news you see first.' : 'How the institute can reach you.'}
      />
      <form onSubmit={submit} className="max-w-2xl space-y-4" noValidate>
        <Alert>{formError}</Alert>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" icon={UserRound} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} />
          <Field label="Email" value={profile.email} disabled hint="Ask an admin to change your email." />
        </div>
        <DetailsFields value={details} onChange={setDetails} errors={errors} student={student} />
        <div className="flex items-center gap-3 pt-1">
          <Button type="submit" icon={Pencil} loading={loading}>
            Save details
          </Button>
          {saved && (
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700">
              <Check className="h-4 w-4" aria-hidden /> Saved
            </span>
          )}
        </div>
      </form>
    </section>
  );
}

function AddressForm({ profile, onSaved }: { profile: UserProfile; onSaved: (p: UserProfile) => void }) {
  const a = profile.address;
  const [line1, setLine1] = useState(a?.line1 ?? '');
  const [line2, setLine2] = useState(a?.line2 ?? '');
  const [city, setCity] = useState(a?.city ?? '');
  const [district, setDistrict] = useState<District | ''>(a?.district ?? '');
  const [postalCode, setPostalCode] = useState(a?.postalCode ?? '');
  const [formError, setFormError] = useState('');
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);
  const values = { line1, line2, city, district, postalCode };
  const { errors, checkNow, setServerErrors } = useLiveErrors(values, () => validate(addressSchema, values).errors);

  async function save(address: unknown) {
    setFormError('');
    setSaved(false);
    setLoading(true);
    try {
      onSaved(await authApi.updateProfile({ address } as never));
      setSaved(true);
      // Came here from a handout button: go back to it.
      const back = new URLSearchParams(window.location.search).get('back');
      if (address && back?.startsWith('/student/')) window.location.assign(back);
    } catch (err) {
      const { message, fields } = apiErrors(err);
      setFormError(message);
      setServerErrors(fields);
    } finally {
      setLoading(false);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (Object.keys(checkNow()).length) return;
    const { data } = validate(addressSchema, values);
    if (data) await save(data);
  }

  async function remove() {
    if (!confirm('Remove your postal address?')) return;
    await save(null);
    setLine1('');
    setLine2('');
    setCity('');
    setDistrict('');
    setPostalCode('');
  }

  return (
    <section id="address" className="surface scroll-mt-24 p-6 sm:p-8">
      <SectionHeader
        title="Postal address"
        description="Where we post printed handouts for the units you buy. Only you and the institute see it."
      />
      <form onSubmit={submit} className="max-w-2xl space-y-4" noValidate>
        <Alert>{formError}</Alert>
        {!a && (
          <Alert kind="info">Add your address to ask for printed handouts. You can skip it if you only study online.</Alert>
        )}
        <Field
          label="House number and street"
          icon={MapPin}
          autoComplete="address-line1"
          value={line1}
          onChange={(e) => setLine1(e.target.value)}
          error={errors.line1}
        />
        <Field
          label="Area / village (optional)"
          autoComplete="address-line2"
          value={line2}
          onChange={(e) => setLine2(e.target.value)}
          error={errors.line2}
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="City / town" autoComplete="address-level2" value={city} onChange={(e) => setCity(e.target.value)} error={errors.city} />
          <Dropdown
            label="District"
            value={district}
            onChange={setDistrict}
            options={DISTRICTS.map((d) => ({ value: d, label: d }))}
            placeholder="Choose"
            error={errors.district}
          />
          <Field
            label="Postal code (optional)"
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={5}
            value={postalCode}
            onChange={(e) => setPostalCode(e.target.value)}
            error={errors.postalCode}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Button type="submit" icon={MapPin} loading={loading}>
            {a ? 'Save address' : 'Add address'}
          </Button>
          {a && (
            <Button type="button" variant="ghost" icon={Trash2} onClick={remove} disabled={loading}>
              Remove
            </Button>
          )}
          {saved && (
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700">
              <Check className="h-4 w-4" aria-hidden /> Saved
            </span>
          )}
        </div>
      </form>
    </section>
  );
}

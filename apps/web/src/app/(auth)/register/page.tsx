'use client';

import { LEVEL_LABEL, LEVELS, registerSchema, STREAM_LABEL, STREAMS, type Level, type SelfRegisterRole, type Stream } from '@lms/shared';
import { BookOpen, KeyRound, Mail, Presentation, User } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { Alert, Button, Card, Field, Select } from '@/components/ui';
import { authApi } from '@/lib/api';
import { nextStepFor } from '@/lib/auth';
import { apiErrors, validate, type FieldErrors } from '@/lib/forms';
import { cn } from '@/lib/utils';

const ROLE_OPTIONS: { value: SelfRegisterRole; title: string; text: string; icon: typeof BookOpen }[] = [
  { value: 'STUDENT', title: 'Student', text: 'Join subjects and learn', icon: BookOpen },
  { value: 'TEACHER', title: 'Teacher', text: 'Publish your own subjects', icon: Presentation },
];

export default function Page() {
  const router = useRouter();
  const { user, setUser } = useAuth();
  const [role, setRole] = useState<SelfRegisterRole>('STUDENT');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [level, setLevel] = useState<Level | ''>('');
  const [stream, setStream] = useState<Stream | ''>('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  // Already signed in when opening the page â†’ skip the form. (While submitting, onSubmit navigates.)
  useEffect(() => {
    if (user && !loading) router.replace(nextStepFor(user));
  }, [user, loading, router]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError('');
    const isStudent = role === 'STUDENT';
    const { data, errors } = validate(registerSchema, {
      name,
      email,
      password,
      role,
      level: isStudent ? level || undefined : undefined,
      stream: isStudent && level === 'AL' ? stream || undefined : undefined,
    });
    // Students must say O/L or A/L so we can show the right courses first.
    if (isStudent && !level) errors.level = 'Choose O/L or A/L';
    setErrors(errors);
    if (!data || errors.level) return;
    setLoading(true);
    try {
      const res = await authApi.register(data);
      setUser(res.user);
      router.replace(nextStepFor(res.user));
    } catch (err) {
      const { message, fields } = apiErrors(err);
      setFormError(message);
      setErrors(fields);
      setLoading(false);
    }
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

        {role === 'STUDENT' && (
          <fieldset>
            <legend className="mb-1.5 block text-sm font-medium text-slate-700">Which exam are you studying for?</legend>
            <div className="grid grid-cols-2 gap-3">
              {LEVELS.map((l) => (
                <label
                  key={l}
                  className={cn(
                    'cursor-pointer rounded-xl border px-3.5 py-2.5 text-center text-sm font-semibold transition focus-within:ring-2 focus-within:ring-brand-500/30',
                    level === l
                      ? 'border-brand-600 bg-brand-50/70 text-brand-700 ring-1 ring-brand-600'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300',
                  )}
                >
                  <input
                    type="radio"
                    name="level"
                    value={l}
                    checked={level === l}
                    onChange={() => setLevel(l)}
                    className="sr-only"
                  />
                  {LEVEL_LABEL[l]}
                </label>
              ))}
            </div>
            {errors.level && <p className="mt-1.5 text-sm text-red-600">{errors.level}</p>}
          </fieldset>
        )}
        {role === 'STUDENT' && level === 'AL' && (
          <div>
            <Select label="A/L stream" value={stream} onChange={(e) => setStream(e.target.value as Stream | '')} required>
              <option value="">Choose your stream</option>
              {STREAMS.map((st) => (
                <option key={st} value={st}>
                  {STREAM_LABEL[st]}
                </option>
              ))}
            </Select>
            {errors.stream && <p className="mt-1.5 text-sm text-red-600">{errors.stream}</p>}
          </div>
        )}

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

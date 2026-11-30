import Link from 'next/link';
import { AccountPanel } from '@/components/auth/AccountPanel';
import { WelcomeHeader } from '@/components/WelcomeHeader';

export default function Page() {
  return (
    <>
      <WelcomeHeader subtitle="Build your courses and publish them for students." />
      <Link
        href="/teacher/courses"
        className="mb-6 block rounded-2xl border border-slate-200 bg-white p-6 transition hover:border-indigo-300 hover:shadow-sm"
      >
        <h2 className="text-base font-semibold">My courses →</h2>
        <p className="mt-1 text-sm text-slate-600">Create courses, add units and YouTube lessons, and publish.</p>
      </Link>
      <AccountPanel />
    </>
  );
}

import Link from 'next/link';
import { AccountPanel } from '@/components/auth/AccountPanel';
import { WelcomeHeader } from '@/components/WelcomeHeader';

export default function Page() {
  return (
    <>
      <WelcomeHeader subtitle="Manage accounts and the platform." />
      <Link
        href="/admin/users"
        className="mb-6 block rounded-2xl border border-slate-200 bg-white p-6 transition hover:border-indigo-300 hover:shadow-sm"
      >
        <h2 className="text-base font-semibold">Users →</h2>
        <p className="mt-1 text-sm text-slate-600">Create accounts, reset passwords and disable access.</p>
      </Link>
      <Link
        href="/admin/courses"
        className="mb-6 block rounded-2xl border border-slate-200 bg-white p-6 transition hover:border-indigo-300 hover:shadow-sm"
      >
        <h2 className="text-base font-semibold">Courses →</h2>
        <p className="mt-1 text-sm text-slate-600">Review every teacher’s courses and unpublish if needed.</p>
      </Link>
      <Link
        href="/admin/payments"
        className="mb-6 block rounded-2xl border border-slate-200 bg-white p-6 transition hover:border-indigo-300 hover:shadow-sm"
      >
        <h2 className="text-base font-semibold">Payments →</h2>
        <p className="mt-1 text-sm text-slate-600">Check bank slips and approve students for their courses.</p>
      </Link>
      <AccountPanel />
    </>
  );
}

import Link from 'next/link';
import { AccountPanel } from '@/components/auth/AccountPanel';
import { WelcomeHeader } from '@/components/WelcomeHeader';

const CARDS = [
  { href: '/student/courses', title: 'Browse courses →', text: 'Find a class, watch free previews and enroll.' },
  { href: '/student/my-courses', title: 'My courses →', text: 'Continue the courses you’re enrolled in.' },
  { href: '/student/payments', title: 'Payments →', text: 'Check the status of your bank slips.' },
];

export default function Page() {
  return (
    <>
      <WelcomeHeader subtitle="Pick up where you left off, or find a new course." />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {CARDS.map((c) => (
          <Link
            key={c.href}
            href={c.href}
            className="rounded-2xl border border-slate-200 bg-white p-6 transition hover:border-indigo-300 hover:shadow-sm"
          >
            <h2 className="text-base font-semibold">{c.title}</h2>
            <p className="mt-1 text-sm text-slate-600">{c.text}</p>
          </Link>
        ))}
      </div>
      <AccountPanel />
    </>
  );
}

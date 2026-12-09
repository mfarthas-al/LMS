import { ArrowLeft, LifeBuoy } from 'lucide-react';
import Link from 'next/link';
import { buttonClass } from '@/components/button-class';
import { Card } from '@/components/ui';

/** No self-service reset yet: an admin issues a new temporary password from the Users page. */
export default function Page() {
  return (
    <Card>
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-inset ring-brand-100">
        <LifeBuoy className="h-5 w-5" aria-hidden />
      </span>
      <h1 className="mt-5 text-[2rem] leading-tight tracking-[-0.035em]">Forgot your password?</h1>
      <p className="mt-2 text-sm leading-relaxed text-slate-600">
        Contact your administrator and ask them to reset it. They&apos;ll give you a temporary password,
        and you&apos;ll choose a new one the next time you sign in.
      </p>
      <Link href="/login" className={buttonClass('primary', 'lg', 'mt-6 w-full')}>
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Back to sign in
      </Link>
    </Card>
  );
}

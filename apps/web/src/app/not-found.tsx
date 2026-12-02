import { ArrowLeft, Compass, GraduationCap } from 'lucide-react';
import Link from 'next/link';
import { buttonClass } from '@/components/button-class';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="px-5 py-5 sm:px-8">
        <Link href="/" className="inline-flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
            <GraduationCap className="h-[18px] w-[18px]" aria-hidden />
          </span>
          <span className="text-base font-semibold tracking-tight">LMS</span>
        </Link>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 pb-24">
        <div className="max-w-md text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-white text-brand-600 shadow-card ring-1 ring-slate-200">
            <Compass className="h-6 w-6" aria-hidden />
          </span>
          <p className="mt-6 text-sm font-semibold text-brand-600">404</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Page not found</h1>
          <p className="mt-3 text-[15px] text-slate-500">
            The page you’re looking for doesn’t exist or may have moved.
          </p>
          <Link href="/" className={buttonClass('primary', 'lg', 'mt-8')}>
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Back to home
          </Link>
        </div>
      </main>
    </div>
  );
}

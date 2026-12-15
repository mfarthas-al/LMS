import type { ReactNode } from 'react';
import { MarketingShell } from '@/features/home/HomePage';

/** Shown on both legal pages. Update when either page changes. */
export const LEGAL_UPDATED = '15 December 2026';

/** Who to contact about personal data or the terms. Replace with a named email or WhatsApp number once chosen. */
export const LEGAL_CONTACT = 'the institute’s admin team (through your teacher, or the contact details given when you joined)';

export function LegalPage({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <MarketingShell>
      <article className="mx-auto max-w-3xl rounded-[1.75rem] bg-white px-6 py-10 ring-1 ring-black/[0.05] sm:px-10">
        <h1 className="text-3xl font-bold tracking-[-0.03em] sm:text-4xl">{title}</h1>
        <p className="mt-2 text-sm text-slate-500">Last updated {LEGAL_UPDATED}</p>
        <p className="mt-6 text-[15px] leading-relaxed text-slate-700">{intro}</p>
        <div className="legal mt-2 text-[15px] leading-relaxed text-slate-700 [&_h2]:mt-9 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-[var(--ocean)] [&_li]:mt-1.5 [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">
          {children}
        </div>
      </article>
    </MarketingShell>
  );
}

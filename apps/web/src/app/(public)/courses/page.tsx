import { LEVEL_LABEL, LEVELS, STREAM_LABEL, STREAMS, type Level, type Stream } from '@lms/shared';
import { Search, SearchX } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CatalogCard } from '@/features/courses/components/CatalogCard';
import { getPublicCatalog } from '@/features/home/data';
import { MarketingShell } from '@/features/home/HomePage';
import { StudentRedirect } from '@/features/public/StudentRedirect';

export const metadata: Metadata = {
  title: 'Browse subjects',
  description: 'O/L and A/L subjects from Sri Lankan teachers: see every unit, lesson and price before you sign up.',
};

const PAGE_SIZE = 12;

const LEVEL_OPTIONS = [
  { value: '', label: 'All grades & streams' },
  ...STREAMS.map((s) => ({ value: `AL:${s}`, label: `A/L ${STREAM_LABEL[s]}` })),
  { value: 'AL', label: 'A/L (all streams)' },
  { value: 'OL', label: LEVEL_LABEL.OL },
  ...LEVELS.filter((l) => l !== 'OL' && l !== 'AL').map((l) => ({ value: l, label: LEVEL_LABEL[l] })),
];

type Params = { q?: string; level?: string; stream?: string; g?: string; page?: string };

/** level + stream from the address (?level=AL&stream=BIO_SCIENCE, or ?g=AL:BIO_SCIENCE from the form). */
function readLevel(p: Params): { level?: Level; stream?: Stream } {
  const [lv, st] = p.g ? p.g.split(':') : [p.level, p.stream];
  const level = lv && (LEVELS as readonly string[]).includes(lv) ? (lv as Level) : undefined;
  const stream = level === 'AL' && st && (STREAMS as readonly string[]).includes(st) ? (st as Stream) : undefined;
  return { level, stream };
}

/**
 * Signed-out catalogue: anyone can see what's on offer before creating an account. Server
 * rendered (search engines, link previews); the filters are a plain GET form.
 */
export default async function Page({ searchParams }: { searchParams: Promise<Params> }) {
  const p = await searchParams;
  const q = (p.q ?? '').trim().slice(0, 100);
  const { level, stream } = readLevel(p);
  const page = Math.max(1, Number(p.page) || 1);
  const data = await getPublicCatalog({ search: q || undefined, level, stream, page: String(page), pageSize: String(PAGE_SIZE) });
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const levelValue = level ? (stream ? `AL:${stream}` : level) : '';

  const query = new URLSearchParams({ ...(q ? { q } : {}), ...(level ? { level } : {}), ...(stream ? { stream } : {}) });
  const pageHref = (n: number) => {
    const qs = new URLSearchParams(query);
    if (n > 1) qs.set('page', String(n));
    const s = qs.toString();
    return s ? `/courses?${s}` : '/courses';
  };
  const studentUrl = `/student/courses${query.toString() ? `?${query}` : ''}`;

  return (
    <MarketingShell>
      <StudentRedirect to={studentUrl} />
      <h1 className="text-[2.2rem] font-bold leading-tight tracking-[-0.035em] sm:text-5xl">Browse subjects</h1>
      <p className="mt-3 max-w-xl text-lg text-slate-600">See every unit, lesson and price. Create a free account when you’re ready to watch or buy.</p>

      <form action="/courses" method="get" role="search" className="mt-8 flex flex-col gap-3 rounded-[1.5rem] bg-white p-3 ring-1 ring-black/[0.05] sm:flex-row sm:items-center">
        <label className="flex min-w-0 flex-1 items-center gap-2 rounded-full bg-[var(--sky)] px-4">
          <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
          <span className="sr-only">Search subjects</span>
          <input name="q" defaultValue={q} placeholder="Subject or teacher" className="min-w-0 flex-1 bg-transparent py-2.5 text-[15px] outline-none placeholder:text-slate-400" />
        </label>
        <label className="sm:w-60">
          <span className="sr-only">Grade or stream</span>
          <select name="g" defaultValue={levelValue} className="w-full rounded-full bg-[var(--sky)] px-4 py-2.5 text-[15px] outline-none">
            {LEVEL_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="rounded-full bg-[var(--ocean)] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--ocean-2)]">
          Search
        </button>
      </form>

      {!data ? (
        <p className="mt-10 rounded-[1.5rem] bg-white px-6 py-10 text-center text-slate-600 ring-1 ring-black/[0.05]">
          Subjects couldn’t be loaded just now. <Link href={pageHref(page)} className="font-semibold text-[var(--ocean)] underline underline-offset-4">Try again</Link>
        </p>
      ) : data.items.length === 0 ? (
        <div className="mt-10 rounded-[1.5rem] bg-white px-6 py-12 text-center ring-1 ring-black/[0.05]">
          <SearchX className="mx-auto h-8 w-8 text-slate-400" aria-hidden />
          <p className="mt-3 font-semibold">No subjects match{q ? ` “${q}”` : ''}</p>
          <p className="mt-1 text-sm text-slate-600">Try another subject or teacher, or a different grade.</p>
          {(q || level) && (
            <Link href="/courses" className="mt-4 inline-block font-semibold text-[var(--ocean)] underline underline-offset-4">
              Show all subjects
            </Link>
          )}
        </div>
      ) : (
        <>
          <p className="mt-8 text-sm text-slate-600">
            {data.total} {data.total === 1 ? 'subject' : 'subjects'}
          </p>
          <ul className="mt-4 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {data.items.map((c) => (
              <li key={c.id}>
                <CatalogCard course={c} href={`/courses/${c.id}`} />
              </li>
            ))}
          </ul>
          {pages > 1 && (
            <nav aria-label="Pages" className="mt-10 flex items-center justify-center gap-3 text-sm font-semibold">
              {page > 1 && (
                <Link href={pageHref(page - 1)} className="rounded-full bg-white px-4 py-2 ring-1 ring-black/[0.08] hover:ring-black/20">
                  Previous
                </Link>
              )}
              <span className="text-slate-600">
                Page {page} of {pages}
              </span>
              {page < pages && (
                <Link href={pageHref(page + 1)} className="rounded-full bg-white px-4 py-2 ring-1 ring-black/[0.08] hover:ring-black/20">
                  Next
                </Link>
              )}
            </nav>
          )}
        </>
      )}
    </MarketingShell>
  );
}

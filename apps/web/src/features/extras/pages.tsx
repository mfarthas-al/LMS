'use client';

import type { CatalogCourse } from '@lms/shared';
import {
  CalendarDays,
  Check,
  ChevronDown,
  Copy,
  Bookmark,
  Info,
  MessageCircle,
  Presentation,
  Share2,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AccountPanel } from '@/components/auth/AccountPanel';
import { useAuth } from '@/components/auth/AuthProvider';
import { buttonClass } from '@/components/button-class';
import { Alert, Avatar, CardGridSkeleton, EmptyState, PageHeader, SectionHeader } from '@/components/ui';
import { seminarWhen } from '@/features/announcements/seminar';
import { useSeminars } from '@/features/announcements/useSeminars';
import { CatalogCard } from '@/features/courses/components/CatalogCard';
import { ProfileForms } from '@/features/profile/ProfileForms';
import { enrollApi } from '@/lib/api';
import { ROLE_HOME, ROLE_LABEL } from '@/lib/auth';
import { apiErrors } from '@/lib/forms';
import { cn } from '@/lib/utils';
import { useSaved } from './saved';
import { MonthCalendar } from './widgets';

/* ───────────── Profile ───────────── */

export function ProfilePage() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <div className="space-y-8">
      <section className="overflow-hidden surface">
        <div className="relative h-32 bg-hero sm:h-40">
          <svg aria-hidden className="absolute -right-10 -top-16 h-64 w-64 text-white/15" viewBox="0 0 200 200" fill="none">
            <circle cx="100" cy="100" r="90" stroke="currentColor" strokeWidth="1.5" />
            <circle cx="100" cy="100" r="60" stroke="currentColor" strokeWidth="1" />
          </svg>
        </div>
        <div className="flex flex-col gap-4 px-6 pb-6 sm:flex-row sm:items-end sm:px-8">
          <span className="relative z-10 -mt-12 inline-flex h-24 w-24 shrink-0 items-center justify-center rounded-full bg-white p-1.5 shadow-raised">
            <Avatar name={user.name} className="!h-full !w-full !text-2xl" />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-3xl tracking-[-0.035em]">{user.name}</h1>
            <p className="truncate text-sm text-slate-500">
              {ROLE_LABEL[user.role]} · {user.email}
            </p>
          </div>
          <Link href="/change-password" className={buttonClass('secondary')}>
            Change password
          </Link>
        </div>
      </section>

      <ProfileForms />

      <section>
        <SectionHeader title="Security" description="Your password and the devices you’re signed in on." />
        <AccountPanel />
      </section>
    </div>
  );
}

/* ───────────── Calendar ───────────── */

export function CalendarPage() {
  const { user } = useAuth();
  const seminars = useSeminars();
  const upcoming = (seminars ?? []).filter((s) => s.eventAt && Date.parse(s.eventAt) > Date.now() - 2 * 3600_000);
  const base = user ? ROLE_HOME[user.role] : '/student';
  return (
    <>
      <PageHeader title="Calendar" description="Seminars and special classes. Teachers and admins add them from Announcements." />
      <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <MonthCalendar full />
        <aside className="surface p-6">
          <h2 className="text-lg font-bold tracking-tight text-brand-600">Upcoming seminars</h2>
          {seminars && upcoming.length === 0 && (
            <div className="mt-6 flex flex-col items-center text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-tile-blue text-brand-600">
                <CalendarDays className="h-5 w-5" aria-hidden />
              </span>
              <p className="mt-3 text-sm font-semibold">Nothing scheduled yet</p>
              <p className="mt-1 text-sm text-slate-500">Seminars and special classes will show up here once they’re posted.</p>
            </div>
          )}
          {upcoming.length > 0 && (
            <ul className="mt-4 divide-y divide-slate-200/70">
              {upcoming.map((s) => (
                <li key={s.id} className="py-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-coral">{seminarWhen(s.eventAt!)}</p>
                  <p className="mt-1 font-semibold text-slate-900">{s.title}</p>
                  <p className="text-xs text-slate-500">by {s.author.name}</p>
                  <div className="mt-2 flex gap-3 text-sm font-medium">
                    {s.joinUrl && (
                      <a href={s.joinUrl} target="_blank" rel="noopener noreferrer" className="text-brand-600 hover:underline">
                        Join link
                      </a>
                    )}
                    <Link href={`${base}/announcements`} className="text-slate-600 hover:underline">
                      Details
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </>
  );
}

/* ───────────── Saved courses ───────────── */

export function SavedPage() {
  const { user } = useAuth();
  const saved = useSaved(user?.id);
  const [all, setAll] = useState<CatalogCourse[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    enrollApi.catalog({ pageSize: 50 }).then(
      (d) => setAll(d.items),
      (err) => setError(apiErrors(err).message),
    );
  }, []);

  const items = all?.filter((c) => saved.ids.includes(c.id)) ?? null;

  return (
    <>
      <PageHeader title="Saved" description="Subjects you’ve saved for later. Tap the save icon on any subject to keep it." />
      <div className="space-y-6">
        <Alert>{error}</Alert>
        {!items && !error && <CardGridSkeleton count={3} />}
        {items?.length === 0 && (
          <EmptyState
            icon={Bookmark}
            title="No saved subjects yet"
            description="Tap the save icon on a subject to keep it here."
            action={
              <Link href="/student/courses" className={buttonClass('primary')}>
                Explore subjects
              </Link>
            }
          />
        )}
        {items && items.length > 0 && (
          <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((c) => (
              <li key={c.id}>
                <CatalogCard course={c} href={`/student/courses/${c.id}`} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

/* ───────────── Invite a friend ───────────── */

export function InvitePage() {
  const [copied, setCopied] = useState(false);
  const [link, setLink] = useState('');
  useEffect(() => setLink(`${window.location.origin}/register`), []);
  const message = `Join me on LMS — video lessons from Sri Lanka's best teachers: ${link}`;

  return (
    <>
      <PageHeader title="Invite a friend" description="Studying is better together. Share the platform with your classmates." />
      <section className="relative isolate overflow-hidden rounded-[2rem] bg-hero p-6 text-white sm:p-10">
        <span className="pointer-events-none absolute -right-16 -top-16 -z-10 h-56 w-56 rounded-full border-[20px] border-white/10" aria-hidden />
        <span className="pointer-events-none absolute bottom-10 right-16 -z-10 h-4 w-12 -rotate-[25deg] rounded-full bg-coral/90 motion-safe:animate-drift" aria-hidden />
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/15 ring-1 ring-white/25">
          <Share2 className="h-5 w-5" aria-hidden />
        </span>
        <h2 className="mt-5 text-2xl font-bold tracking-tight text-white">Share your invite link</h2>
        <p className="mt-2 max-w-lg text-white/85">Send this link to a friend. They can create a free account and watch free previews right away.</p>
        <div className="mt-6 flex max-w-xl flex-col gap-3 sm:flex-row">
          <div className="flex h-12 min-w-0 flex-1 items-center rounded-full bg-white/15 px-5 text-sm ring-1 ring-inset ring-white/25">
            <span className="truncate">{link}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(link).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              });
            }}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-coral px-6 text-sm font-semibold text-white shadow-coral hover:brightness-105"
          >
            {copied ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
            {copied ? 'Copied' : 'Copy link'}
          </button>
        </div>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex h-11 items-center gap-2 rounded-xl bg-[#25D366] px-5 text-sm font-semibold text-white shadow-raised hover:brightness-105"
        >
          <MessageCircle className="h-4 w-4" aria-hidden />
          Share on WhatsApp
        </a>
      </section>
    </>
  );
}

/* ───────────── Help center ───────────── */

const FAQ_STUDENT = [
  { q: 'How do I buy a subject?', a: 'Open the subject, choose “Buy” on a unit (or “Buy all units” to pay once; some subjects take a discount off for this), deposit or transfer the fee to the account shown, then upload a photo of your slip. An admin checks it and unlocks the subject, usually within a day.' },
  { q: 'My slip was rejected. What now?', a: 'The reason is shown on your Payments page. Fix the issue (for example the amount or a clearer photo) and upload a new slip from the subject page.' },
  { q: 'Can I download the videos?', a: 'No. Lessons are streamed inside the app only. You can watch them as many times as you like while you have access.' },
  { q: 'Why was I signed out on another device?', a: 'Student accounts can be used on a limited number of devices, and only one can play a video at a time. Signing in on a new device signs out the least recently used one.' },
  { q: 'Can I change the video speed?', a: 'Yes. Use the speed menu in the player (0.75× to 2×). You can also skip 10 seconds back or forward and watch in fullscreen.' },
  { q: 'I forgot my password.', a: 'Ask your institute administrator to reset it. You’ll get a temporary password and choose a new one when you sign in.' },
];
const FAQ_TEACHER = [
  { q: 'How do I add a lesson video?', a: 'Upload the video to YouTube as Unlisted (not Public or Private), copy its link, and paste it into the lesson form. The video is checked and previewed before you save.' },
  { q: 'Why can’t I publish my subject?', a: 'A subject needs at least one lesson with a video before students can find it.' },
  { q: 'Can students see the YouTube link?', a: 'No. Students watch in a protected player with their name watermarked on the video; the link is never shown.' },
  { q: 'Can I delete a subject?', a: 'Only while no student has paid for it. After that, unpublish it to hide it from the catalogue.' },
];

export function HelpPage({ audience }: { audience: 'student' | 'teacher' }) {
  const faq = audience === 'teacher' ? FAQ_TEACHER : FAQ_STUDENT;
  const [open, setOpen] = useState<number | null>(0);
  return (
    <>
      <PageHeader title="Help center" description="Answers to common questions." />
      <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <ul className="space-y-3">
          {faq.map((f, i) => (
            <li key={f.q} className="overflow-hidden surface">
              <button
                type="button"
                onClick={() => setOpen(open === i ? null : i)}
                aria-expanded={open === i}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-[15px] font-semibold"
              >
                {f.q}
                <ChevronDown className={cn('h-4 w-4 shrink-0 text-slate-400 transition', open === i && 'rotate-180')} aria-hidden />
              </button>
              {open === i && <p className="animate-fade-in px-5 pb-5 text-sm leading-relaxed text-slate-600">{f.a}</p>}
            </li>
          ))}
        </ul>
        <aside className="rounded-3xl bg-tile-blue p-6">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-brand-600 shadow-card">
            {audience === 'teacher' ? <Presentation className="h-5 w-5" aria-hidden /> : <Info className="h-5 w-5" aria-hidden />}
          </span>
          <h2 className="mt-4 text-lg font-bold tracking-tight text-brand-600">Still need help?</h2>
          <p className="mt-1 text-sm text-slate-600">Contact your institute administrator — they can help with payments, access and your account.</p>
        </aside>
      </div>
    </>
  );
}

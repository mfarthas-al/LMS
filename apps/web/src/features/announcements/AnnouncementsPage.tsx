'use client';

import { announcementSchema, type Announcement, type AnnouncementInput, type AnnouncementKind, type Paginated } from '@lms/shared';
import { CalendarClock, ExternalLink, ImagePlus, Megaphone, Pencil, Send, Trash2, Users } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Dropdown } from '@/components/Dropdown';
import { useAuth } from '@/components/auth/AuthProvider';
import {
  Alert,
  Avatar,
  Badge,
  Button,
  EmptyState,
  Field,
  PageHeader,
  Pagination,
  Segmented,
  Skeleton,
  TextArea,
} from '@/components/ui';
import { RoleBadge, timeAgo } from '@/features/admin/components/ActivityFeed';
import { communityApi } from '@/lib/api';
import { apiErrors, validate, type FieldErrors } from '@/lib/forms';
import { ANNOUNCEMENTS_CHANGED } from './events';
import {
  audienceLabel,
  audienceOptions,
  decodeAudience,
  encodeAudience,
  fromDateTimeInputs,
  seminarSoon,
  seminarWhen,
  toDateTimeInputs,
} from './seminar';

const PAGE_SIZE = 10;

/**
 * Announcements and seminars. Teachers and admins post, for everyone or for O/L, A/L or one A/L
 * stream; students only see the ones meant for them. A seminar has a date, time and optional link,
 * and also shows on students' dashboards and the calendar. The author (or an admin) can edit or delete.
 */
export function AnnouncementsPage() {
  const { user } = useAuth();
  const canPost = !!user && user.role !== 'STUDENT';
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paginated<Announcement> | null>(null);
  const [error, setError] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  const load = useCallback(() => {
    setError('');
    communityApi.announcements({ page, pageSize: PAGE_SIZE }).then(setData, (err) => setError(apiErrors(err).message));
  }, [page]);

  useEffect(load, [load]);

  function changed() {
    window.dispatchEvent(new Event(ANNOUNCEMENTS_CHANGED));
    load();
  }

  async function remove(a: Announcement) {
    if (!confirm(`Delete “${a.title}”? Everyone will stop seeing it.`)) return;
    try {
      await communityApi.removeAnnouncement(a.id);
      changed();
    } catch (err) {
      setError(apiErrors(err).message);
    }
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <>
      <PageHeader
        title="Announcements"
        description={
          canPost
            ? 'Post news or a seminar for everyone, or only for O/L, A/L or one A/L stream. Seminars also show on students’ dashboards and calendars.'
            : 'News from your teachers and the institute, newest first.'
        }
      />
      <div className="mx-auto max-w-3xl space-y-6">
        {canPost && (
          <section className="surface p-5 sm:p-6">
            <h2 className="mb-4 flex items-center gap-2 text-lg font-bold tracking-tight text-brand-600">
              <Megaphone className="h-4 w-4 text-brand-600" aria-hidden />
              New announcement
            </h2>
            <AnnouncementForm
              submitLabel="Post"
              onSubmit={async (input) => {
                await communityApi.postAnnouncement(input);
                setPage(1);
                changed();
              }}
            />
          </section>
        )}

        <Alert>{error}</Alert>

        {!data && !error && (
          <div className="space-y-4">
            {[0, 1].map((i) => (
              <Skeleton key={i} className="h-40 rounded-3xl" />
            ))}
          </div>
        )}

        {data?.items.length === 0 && (
          <EmptyState
            icon={Megaphone}
            title="No announcements yet"
            description={canPost ? 'Your first post will appear here for everyone.' : 'News from your teachers will appear here.'}
          />
        )}

        {data?.items.map((a) =>
          editingId === a.id ? (
            <section key={a.id} className="rounded-3xl border border-brand-200 bg-white p-5 shadow-card sm:p-6">
              <h2 className="mb-4 text-lg font-bold tracking-tight text-brand-600">Edit announcement</h2>
              <AnnouncementForm
                initial={a}
                submitLabel="Save changes"
                onCancel={() => setEditingId(null)}
                onSubmit={async (input) => {
                  await communityApi.updateAnnouncement(a.id, input);
                  setEditingId(null);
                  changed();
                }}
              />
            </section>
          ) : (
            <article key={a.id} className="surface p-5 sm:p-6">
              <header className="flex items-start gap-3">
                <Avatar name={a.author.name} />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                    <span className="font-semibold text-slate-900">{a.author.name}</span>
                    <RoleBadge role={a.author.role} />
                    {canPost && (
                      <Badge tone="slate">
                        <Users className="h-3 w-3" aria-hidden />
                        {audienceLabel(a.audienceLevel, a.audienceStream)}
                      </Badge>
                    )}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500" title={new Date(a.createdAt).toLocaleString('en-LK')}>
                    {timeAgo(a.createdAt)}
                    {a.updatedAt !== a.createdAt && new Date(a.updatedAt).getTime() - new Date(a.createdAt).getTime() > 1000 && ' · edited'}
                  </p>
                </div>
                {a.canManage && (
                  <div className="flex shrink-0 gap-1">
                    <Button variant="ghost" size="sm" icon={Pencil} onClick={() => setEditingId(a.id)} aria-label="Edit announcement">
                      <span className="hidden sm:inline">Edit</span>
                    </Button>
                    <Button variant="ghost" size="sm" icon={Trash2} onClick={() => remove(a)} aria-label="Delete announcement">
                      <span className="hidden sm:inline">Delete</span>
                    </Button>
                  </div>
                )}
              </header>
              {a.kind === 'SEMINAR' && a.eventAt && <SeminarStrip a={a} />}
              <h2 className="mt-4 text-lg font-semibold leading-snug">{a.title}</h2>
              <p className="mt-2 whitespace-pre-line break-words text-[15px] leading-relaxed text-slate-600">{a.body}</p>
            </article>
          ),
        )}

        {data && <Pagination page={page} pages={pages} total={data.total} noun="announcements" onChange={setPage} />}
      </div>
    </>
  );
}

/** Date, time and join link of a seminar, shown above its title. */
function SeminarStrip({ a }: { a: Announcement }) {
  const soon = seminarSoon(a.eventAt!);
  const past = Date.parse(a.eventAt!) < Date.now() - 2 * 3600_000;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-[var(--sky)] px-4 py-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white">
        <CalendarClock className="h-5 w-5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-coral">{past ? 'Seminar · over' : 'Seminar'}</p>
        <p className="font-semibold text-brand-600">
          {seminarWhen(a.eventAt!)}
          {soon && !past && <span className="ml-2 rounded-full bg-coral px-2 py-0.5 text-xs font-semibold text-white">{soon}</span>}
        </p>
      </div>
      {a.joinUrl && !past && (
        <a
          href={a.joinUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-brand-600 ring-1 ring-black/[0.06] hover:ring-black/20"
        >
          Join link
          <ExternalLink className="h-3.5 w-3.5" aria-hidden />
        </a>
      )}
    </div>
  );
}

function AnnouncementForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: Announcement;
  submitLabel: string;
  onSubmit: (input: AnnouncementInput) => Promise<void>;
  onCancel?: () => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [body, setBody] = useState(initial?.body ?? '');
  const [kind, setKind] = useState<AnnouncementKind>(initial?.kind ?? 'GENERAL');
  const start = toDateTimeInputs(initial?.eventAt ?? null);
  const [date, setDate] = useState(start.date);
  const [time, setTime] = useState(start.time);
  const [joinUrl, setJoinUrl] = useState(initial?.joinUrl ?? '');
  const [audience, setAudience] = useState(initial ? encodeAudience(initial) : '');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFormError('');
    const seminar = kind === 'SEMINAR';
    const { data, errors } = validate(announcementSchema, {
      title,
      body,
      kind,
      eventAt: seminar ? fromDateTimeInputs(date, time) : null,
      joinUrl: seminar ? joinUrl : null,
      ...decodeAudience(audience),
    });
    setErrors(errors);
    if (!data) return;
    setLoading(true);
    try {
      await onSubmit(data);
      if (!initial) {
        setTitle('');
        setBody('');
        setDate('');
        setTime('');
        setJoinUrl('');
      }
    } catch (err) {
      const { message, fields } = apiErrors(err);
      setFormError(message);
      setErrors(fields);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Alert>{formError}</Alert>
      <Segmented
        label="Type"
        value={kind}
        onChange={setKind}
        options={[
          { value: 'GENERAL', label: 'Announcement' },
          { value: 'SEMINAR', label: 'Seminar / special class' },
        ]}
      />
      <Field
        label="Title"
        placeholder={kind === 'SEMINAR' ? 'e.g. Combined Maths revision seminar' : 'e.g. No class this Saturday'}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        error={errors.title}
      />
      {kind === 'SEMINAR' && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} error={errors.eventAt} />
          <Field label="Start time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          <Field
            label="Join link (optional)"
            placeholder="https://zoom.us/j/…"
            value={joinUrl}
            onChange={(e) => setJoinUrl(e.target.value)}
            error={errors.joinUrl}
            className="sm:col-span-2"
          />
        </div>
      )}
      <Dropdown label="Who is it for?" value={audience} onChange={setAudience} options={audienceOptions()} />
      <TextArea
        label="Message"
        placeholder={
          kind === 'SEMINAR' ? 'What it covers, who it’s for, anything students should prepare.' : 'Your news for students.'
        }
        value={body}
        onChange={(e) => setBody(e.target.value)}
        error={errors.body}
        rows={5}
      />
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <Button type="submit" icon={Send} loading={loading}>
          {submitLabel}
        </Button>
        {onCancel && (
          <Button type="button" variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="button" variant="ghost" icon={ImagePlus} disabled title="Photo upload is coming soon">
          Add photo · coming soon
        </Button>
      </div>
    </form>
  );
}

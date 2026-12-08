'use client';

import { announcementSchema, type Announcement, type AnnouncementInput, type Paginated } from '@lms/shared';
import { ImagePlus, Megaphone, Pencil, Send, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { Alert, Avatar, Button, EmptyState, Field, PageHeader, Pagination, Skeleton, TextArea } from '@/components/ui';
import { RoleBadge, timeAgo } from '@/features/admin/components/ActivityFeed';
import { communityApi } from '@/lib/api';
import { apiErrors, validate, type FieldErrors } from '@/lib/forms';
import { ANNOUNCEMENTS_CHANGED } from './events';

const PAGE_SIZE = 10;

/**
 * Announcements for everyone. Teachers and admins can post; the author (or an admin) can edit
 * or delete. Each post shows who wrote it and whether they're an admin or a teacher.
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
            ? 'Post news for everyone on the platform, like a seminar or a class change. Every student and teacher sees it.'
            : 'News from your teachers and the institute, newest first.'
        }
      />
      <div className="mx-auto max-w-3xl space-y-6">
        {canPost && (
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-card sm:p-6">
            <h2 className="mb-4 flex items-center gap-2 text-[15px] font-semibold">
              <Megaphone className="h-4 w-4 text-brand-600" aria-hidden />
              New announcement
            </h2>
            <AnnouncementForm
              submitLabel="Post to everyone"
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
              <h2 className="mb-4 text-[15px] font-semibold">Edit announcement</h2>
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
            <article key={a.id} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-card sm:p-6">
              <header className="flex items-start gap-3">
                <Avatar name={a.author.name} />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                    <span className="font-semibold text-slate-900">{a.author.name}</span>
                    <RoleBadge role={a.author.role} />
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
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFormError('');
    const { data, errors } = validate(announcementSchema, { title, body });
    setErrors(errors);
    if (!data) return;
    setLoading(true);
    try {
      await onSubmit(data);
      if (!initial) {
        setTitle('');
        setBody('');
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
      <Field
        label="Title"
        placeholder="e.g. Free A/L Physics seminar — Saturday 10 am"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        error={errors.title}
      />
      <TextArea
        label="Message"
        placeholder="Date, time, place or link, and anything students should bring."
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

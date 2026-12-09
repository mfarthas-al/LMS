'use client';

import { lessonCreateSchema, parseYouTubeId, youTubeThumbnailUrl, type LessonFormInput, type ManagedLesson, type YouTubeCheckResult } from '@lms/shared';
import { CheckCircle2, Loader2, Video as VideoIcon } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Alert, Button, Checkbox, Field, TextArea } from '@/components/ui';
import { coursesApi } from '@/lib/api';
import { PlayableThumbnail, VideoEmbed } from './VideoPreview';
import { apiErrors, validate, type FieldErrors } from '@/lib/forms';

type Preview =
  | { state: 'idle' }
  | { state: 'checking'; videoId: string }
  | { state: 'ok'; video: YouTubeCheckResult }
  | { state: 'error'; message: string };

/** Add or edit a lesson. The YouTube link is checked live and previewed with its title and thumbnail. */
export function LessonForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: ManagedLesson;
  submitLabel: string;
  onSubmit: (input: LessonFormInput) => Promise<void>;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [link, setLink] = useState(initial?.youtubeVideoId ? `https://youtu.be/${initial.youtubeVideoId}` : '');
  const [isFreePreview, setFreePreview] = useState(initial?.isFreePreview ?? false);
  const [preview, setPreview] = useState<Preview>({ state: 'idle' });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  // Check the link shortly after the teacher stops typing.
  useEffect(() => {
    const trimmed = link.trim();
    if (!trimmed) return setPreview({ state: 'idle' });
    const videoId = parseYouTubeId(trimmed);
    if (!videoId) return setPreview({ state: 'error', message: 'This doesn’t look like a YouTube video link.' });
    setPreview({ state: 'checking', videoId });
    let cancelled = false;
    const t = setTimeout(() => {
      coursesApi
        .checkYouTube(trimmed)
        .then((video) => !cancelled && setPreview({ state: 'ok', video }))
        .catch((err) => !cancelled && setPreview({ state: 'error', message: apiErrors(err).message }));
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [link]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFormError('');
    const values = { title, description, youtubeUrl: link, isFreePreview };
    const { data, errors } = validate(lessonCreateSchema, values);
    setErrors(errors);
    if (!data) return;
    setLoading(true);
    try {
      await onSubmit(values);
    } catch (err) {
      const { message, fields } = apiErrors(err);
      setFormError(message);
      setErrors(fields);
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5" noValidate>
      <Alert>{formError}</Alert>
      <Field
        label="Lesson title"
        placeholder="e.g. Introduction to limits"
        hint="No need to type “Lesson 1” — lessons are numbered automatically."
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        error={errors.title}
        autoFocus
        required
      />
      <div className="grid gap-4 md:grid-cols-[1fr_16rem]">
        <div className="space-y-1.5">
          <Field
            label="YouTube video link"
            placeholder="https://youtu.be/…"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            error={errors.youtubeUrl ?? (preview.state === 'error' ? preview.message : undefined)}
            hint="Upload the video to YouTube as Unlisted (not Public or Private), then paste its link here. You can add it later."
          />
        </div>
        <VideoPreview preview={preview} />
      </div>
      <TextArea
        label="Notes for students (optional)"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        error={errors.description}
        rows={3}
      />
      <Checkbox
        label="Free preview"
        hint="Anyone signed in can watch this lesson without buying the course."
        checked={isFreePreview}
        onChange={setFreePreview}
      />
      <div className="flex flex-wrap gap-2 border-t border-slate-200/70 pt-4">
        <Button type="submit" loading={loading} disabled={preview.state === 'checking'}>
          {submitLabel}
        </Button>
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function VideoPreview({ preview }: { preview: Preview }) {
  if (preview.state === 'idle' || preview.state === 'error') {
    return (
      <div className="hidden aspect-video flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-white text-xs text-slate-400 md:flex">
        <VideoIcon className="h-5 w-5" aria-hidden />
        Video preview
      </div>
    );
  }
  if (preview.state === 'checking') {
    return (
      <div className="space-y-1.5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={youTubeThumbnailUrl(preview.videoId)} alt="" className="aspect-video w-full rounded-lg object-cover opacity-50" />
        <p className="flex items-center gap-1.5 text-xs text-slate-600"><Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />Checking video…</p>
      </div>
    );
  }
  return <CheckedVideo key={preview.video.videoId} video={preview.video} />;
}

function CheckedVideo({ video }: { video: YouTubeCheckResult }) {
  const [playing, setPlaying] = useState(false);
  return (
    <div className="space-y-1.5">
      {playing ? (
        <VideoEmbed videoId={video.videoId} title={video.title} />
      ) : (
        <PlayableThumbnail
          videoId={video.videoId}
          label={`Play video: ${video.title}`}
          onClick={() => setPlaying(true)}
          className="aspect-video w-full rounded-lg"
          quality="hqdefault"
        />
      )}
      <p className="flex items-start gap-1.5 text-xs text-slate-600"><CheckCircle2 className="mt-px h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden /><span className="line-clamp-2">{video.title}</span></p>
    </div>
  );
}

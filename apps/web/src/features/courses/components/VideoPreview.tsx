'use client';

import { Play } from 'lucide-react';

/**
 * Plain YouTube embed for teachers and admins to check a lesson's video while editing.
 * Students will get the protected, watermarked player instead (phase 4).
 */
export function VideoEmbed({ videoId, title }: { videoId: string; title: string }) {
  return (
    <div className="aspect-video w-full overflow-hidden rounded-xl bg-slate-900 shadow-raised">
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?autoplay=1&rel=0&modestbranding=1`}
        title={title}
        className="h-full w-full"
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
      />
    </div>
  );
}

/** Video thumbnail with a play icon. */
export function PlayableThumbnail({
  videoId,
  label,
  onClick,
  className = 'h-12 w-20',
  quality = 'mqdefault',
}: {
  videoId: string;
  label: string;
  onClick: () => void;
  className?: string;
  quality?: 'mqdefault' | 'hqdefault';
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`group relative shrink-0 overflow-hidden rounded-md bg-slate-100 ring-1 ring-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`https://i.ytimg.com/vi/${videoId}/${quality}.jpg`} alt="" className="h-full w-full object-cover" />
      <span className="absolute inset-0 flex items-center justify-center bg-black/25 transition group-hover:bg-black/40">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-slate-900 shadow-raised transition group-hover:scale-105">
          <Play className="ml-0.5 h-3.5 w-3.5 fill-current" aria-hidden />
        </span>
      </span>
    </button>
  );
}

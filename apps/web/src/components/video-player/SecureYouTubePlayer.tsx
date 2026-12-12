'use client';

import { ApiError } from '@lms/api-client';
import type { LessonProgressInfo, PlaybackGrant } from '@lms/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Dropdown } from '@/components/Dropdown';
import { learnApi } from '@/lib/api';
import { apiErrors } from '@/lib/forms';
import { cn } from '@/lib/utils';
import { Watermark } from './Watermark';

/* ---------- YouTube IFrame API loader ---------- */

interface YTPlayer {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  setPlaybackRate(rate: number): void;
  mute(): void;
  unMute(): void;
  isMuted(): boolean;
  getIframe(): HTMLIFrameElement;
  destroy(): void;
}
interface YTNamespace {
  Player: new (el: HTMLElement, opts: Record<string, unknown>) => YTPlayer;
}
declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YTNamespace> | null = null;
function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  apiPromise ??= new Promise((resolve, reject) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve(window.YT!);
    };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.async = true;
    s.onerror = () => {
      apiPromise = null;
      reject(new Error('Could not load the video player.'));
    };
    document.head.appendChild(s);
  });
  return apiPromise;
}

const YT_STATE = { ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3 } as const;
/** How often the playing position is sampled, for the clock and for "parts watched". */
const TICK_MS = 500;
const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

type Status =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ready'; playing: boolean; ended: boolean }
  | { kind: 'elsewhere'; message: string }
  | { kind: 'stopped'; message: string }
  | { kind: 'error'; message: string };

/**
 * Protected lesson player.
 * 1. The video ID is fetched only when the viewer presses play, from an access-checked API.
 * 2. YouTube's own controls are off and the iframe can't be clicked or focused, so its title,
 *    logo, "Watch on YouTube", share and suggested-video links are unreachable. Our own controls
 *    drive it through the IFrame API.
 * 3. Fullscreen applies to our frame, so the watermark stays on screen in fullscreen.
 * 4. A moving watermark with the viewer's identity; removing or hiding it, or making the iframe
 *    clickable again, stops playback and is reported (audited server-side).
 * 5. One playing device per student, enforced by heartbeats.
 * 6. Progress: the parts actually played (not skipped) are sent with each heartbeat, and playback
 *    resumes where the student stopped last time.
 * Limit: a determined user with dev tools can still read the video ID, and no web page can stop
 * screen recording. The watermark is what makes such leaks traceable. See docs/security.md.
 */
export function SecureYouTubePlayer({
  lessonId,
  title,
  onProgress,
}: {
  lessonId: string;
  title: string;
  /** Called with the lesson's progress after each report (students only). */
  onProgress?: (progress: LessonProgressInfo) => void;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const watermarkRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const grantRef = useRef<PlaybackGrant | null>(null);
  /** Parts played since the last report, and the previous sample to measure from. */
  const pendingRef = useRef<[number, number][]>([]);
  const lastSampleRef = useRef<{ t: number; at: number } | null>(null);
  const speedRef = useRef(1);
  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;

  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [grant, setGrant] = useState<PlaybackGrant | null>(null);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [pseudoFull, setPseudoFull] = useState(false);

  /** Tears the player down and shows a message instead. */
  const halt = useCallback((kind: 'stopped' | 'error', message: string) => {
    lastSampleRef.current = null;
    playerRef.current?.destroy();
    playerRef.current = null;
    if (hostRef.current) hostRef.current.innerHTML = '';
    const g = grantRef.current;
    grantRef.current = null;
    setGrant(null);
    if (g && kind === 'error') void learnApi.stopPlayback(g.playbackId).catch(() => undefined);
    setStatus({ kind, message });
  }, []);

  /**
   * Notes the part played since the previous sample. A jump (seeking) or a gap longer than the
   * playback speed allows isn't counted, so only parts really played end up as "watched".
   */
  const sample = useCallback(() => {
    const p = playerRef.current;
    if (!p) return;
    const now = Date.now();
    const t = p.getCurrentTime();
    const prev = lastSampleRef.current;
    const isPlaying = p.getPlayerState() === YT_STATE.PLAYING;
    if (prev && isPlaying) {
      const moved = t - prev.t;
      const allowed = ((now - prev.at) / 1000) * speedRef.current * 1.5 + 0.5;
      if (moved > 0 && moved <= allowed) {
        const pending = pendingRef.current;
        const last = pending[pending.length - 1];
        if (last && Math.abs(last[1] - prev.t) < 0.01) last[1] = t;
        else pending.push([prev.t, t]);
      }
    }
    lastSampleRef.current = isPlaying ? { t, at: now } : null;
  }, []);

  /** Heartbeat with the parts watched since the last one. Stops the player if another device took over. */
  const report = useCallback(async () => {
    const g = grantRef.current;
    const p = playerRef.current;
    if (!g) return;
    const ranges = pendingRef.current;
    pendingRef.current = [];
    try {
      const res = await learnApi.heartbeat(g.playbackId, {
        ranges,
        ...(p ? { position: p.getCurrentTime(), duration: p.getDuration() || undefined } : {}),
      });
      if (res.progress) onProgressRef.current?.(res.progress);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) halt('stopped', err.message);
      else pendingRef.current = [...ranges, ...pendingRef.current]; // try again with the next one
    }
  }, [halt]);

  /** Ask the API for a grant, then build the YouTube player. */
  const start = useCallback(
    async (takeOver = false) => {
      setStatus({ kind: 'loading' });
      let g: PlaybackGrant;
      try {
        [g] = await Promise.all([learnApi.startPlayback(lessonId, takeOver), loadYouTubeApi()]);
      } catch (err) {
        if (err instanceof ApiError && err.code === 'PLAYING_ELSEWHERE') {
          return setStatus({ kind: 'elsewhere', message: err.message });
        }
        return setStatus({ kind: 'error', message: err instanceof ApiError ? apiErrors(err).message : (err as Error).message });
      }
      grantRef.current = g;
      setGrant(g);

      const host = hostRef.current;
      if (!host || !window.YT) return;
      host.innerHTML = '';
      const mount = document.createElement('div');
      host.appendChild(mount);
      playerRef.current = new window.YT.Player(mount, {
        host: 'https://www.youtube-nocookie.com',
        videoId: g.videoId,
        width: '100%',
        height: '100%',
        playerVars: {
          autoplay: 1,
          controls: 0,
          disablekb: 1,
          fs: 0,
          rel: 0,
          modestbranding: 1,
          iv_load_policy: 3,
          playsinline: 1,
          cc_load_policy: 0,
          origin: window.location.origin,
          ...(g.resumeAt > 0 ? { start: Math.floor(g.resumeAt) } : {}),
        },
        events: {
          onReady: (e: { target: YTPlayer }) => {
            const iframe = e.target.getIframe();
            iframe.setAttribute('tabindex', '-1');
            iframe.setAttribute('aria-hidden', 'true');
            setDuration(e.target.getDuration());
            setMuted(e.target.isMuted());
            e.target.playVideo();
            setStatus({ kind: 'ready', playing: true, ended: false });
          },
          onStateChange: (e: { data: number; target: YTPlayer }) => {
            if (e.data === YT_STATE.PLAYING || e.data === YT_STATE.BUFFERING) {
              setDuration(e.target.getDuration());
              setStatus({ kind: 'ready', playing: true, ended: false });
            } else if (e.data === YT_STATE.PAUSED) {
              sample();
              lastSampleRef.current = null;
              void report();
              setStatus({ kind: 'ready', playing: false, ended: false });
            } else if (e.data === YT_STATE.ENDED) {
              sample();
              lastSampleRef.current = null;
              void report();
              setStatus({ kind: 'ready', playing: false, ended: true });
            }
          },
          onError: () => halt('error', 'This video can’t be played right now.'),
        },
      });
    },
    [lessonId, halt, sample, report],
  );

  // Clock for the progress bar, and sampling of the parts played.
  useEffect(() => {
    if (status.kind !== 'ready') return;
    const t = setInterval(() => {
      const p = playerRef.current;
      if (p) setTime(p.getCurrentTime());
      sample();
    }, TICK_MS);
    return () => clearInterval(t);
  }, [status.kind, sample]);

  // Heartbeats keep this device as the student's one active player, and carry progress.
  useEffect(() => {
    if (!grant) return;
    const t = setInterval(() => void report(), grant.heartbeatSeconds * 1000);
    return () => clearInterval(t);
  }, [grant, report]);

  // Send the last watched part, then release the device slot, when leaving the page.
  useEffect(
    () => () => {
      const g = grantRef.current;
      sample();
      if (g) void report().finally(() => learnApi.stopPlayback(g.playbackId).catch(() => undefined));
      playerRef.current?.destroy();
    },
    [sample, report], // both stable, so this runs once, on unmount
  );

  // Tamper check: watermark must stay present and visible; the iframe must stay unclickable.
  useEffect(() => {
    if (!grant) return;
    const stage = stageRef.current;
    let tripped = false;
    const check = () => {
      if (tripped) return;
      const wm = watermarkRef.current;
      const iframe = hostRef.current?.querySelector('iframe');
      let reason: 'watermark_tampered' | 'player_tampered' | null = null;
      if (!stage || !wm || !stage.contains(wm) || !isShown(wm, stage) || !partsShown(wm, grant.watermark[0] ?? ''))
        reason = 'watermark_tampered';
      else if (iframe && getComputedStyle(iframe).pointerEvents !== 'none') reason = 'player_tampered';
      if (reason) {
        tripped = true;
        observer.disconnect();
        void learnApi.report(grant.playbackId, reason).catch(() => undefined);
        halt('stopped', 'Playback stopped because the video protection was changed. Reload the page to watch again.');
      }
    };
    const observer = new MutationObserver(check);
    if (stage) observer.observe(stage, { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'class', 'hidden'] });
    const t = setInterval(check, 1000);
    return () => {
      observer.disconnect();
      clearInterval(t);
    };
  }, [grant, halt]);

  // Track real fullscreen.
  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === stageRef.current);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const playing = status.kind === 'ready' && status.playing;

  function togglePlay() {
    const p = playerRef.current;
    if (!p) return;
    if (playing) p.pauseVideo();
    else {
      if (status.kind === 'ready' && status.ended) p.seekTo(0, true);
      p.playVideo();
    }
  }
  function seek(to: number) {
    const p = playerRef.current;
    if (!p) return;
    const t = Math.max(0, Math.min(duration || to, to));
    p.seekTo(t, true);
    setTime(t);
  }
  function toggleMute() {
    const p = playerRef.current;
    if (!p) return;
    if (p.isMuted()) p.unMute();
    else p.mute();
    setMuted(!muted);
  }
  function changeSpeed(rate: number) {
    sample();
    playerRef.current?.setPlaybackRate(rate);
    speedRef.current = rate;
    setSpeed(rate);
  }
  async function toggleFullscreen() {
    const stage = stageRef.current;
    if (!stage) return;
    if (document.fullscreenElement) return void document.exitFullscreen();
    if (stage.requestFullscreen) {
      try {
        await stage.requestFullscreen();
        return;
      } catch {
        /* fall through to in-page fullscreen */
      }
    }
    setPseudoFull((v) => !v); // iPhone Safari: no element fullscreen
  }

  function onKey(e: React.KeyboardEvent) {
    if (status.kind !== 'ready') return;
    if (e.key === ' ' || e.key === 'k') togglePlay();
    else if (e.key === 'ArrowLeft') seek(time - 10);
    else if (e.key === 'ArrowRight') seek(time + 10);
    else if (e.key === 'f') void toggleFullscreen();
    else if (e.key === 'm') toggleMute();
    else return;
    e.preventDefault();
  }

  const showCover = status.kind !== 'ready' || !status.playing;
  const coverOpaque = status.kind !== 'ready' || status.ended;

  return (
    <div
      ref={stageRef}
      tabIndex={0}
      onKeyDown={onKey}
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
      className={cn(
        'group relative w-full select-none overflow-hidden bg-black outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
        fullscreen ? 'h-full' : 'aspect-video rounded-xl',
        pseudoFull && 'fixed inset-0 z-50 aspect-auto rounded-none',
      )}
    >
      {/* YouTube iframe: never receives clicks or focus. It is 160px taller than the frame and shifted up
          80px: the 16:9 video still fills the frame exactly, while YouTube's own title bar (top) and
          "More videos" / logo strip (bottom) sit in its letterbox bars, outside the visible area. */}
      <div
        ref={hostRef}
        className="absolute inset-0 [&_iframe]:pointer-events-none [&_iframe]:absolute [&_iframe]:left-0 [&_iframe]:top-[-80px] [&_iframe]:h-[calc(100%+160px)] [&_iframe]:w-full"
      />

      {/* Click layer: play/pause, double-click fullscreen */}
      {status.kind === 'ready' && (
        <div className="absolute inset-0 z-10" onClick={togglePlay} onDoubleClick={() => void toggleFullscreen()} />
      )}

      {grant && <Watermark ref={watermarkRef} lines={grant.watermark} />}

      {/* Cover: hides YouTube's own pause / end screens and shows our messages */}
      {showCover && (
        <div
          className={cn(
            'absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 p-6 text-center text-white',
            coverOpaque ? 'bg-slate-950' : 'bg-black/70',
          )}
          onClick={status.kind === 'ready' ? togglePlay : undefined}
        >
          {(status.kind === 'idle' || status.kind === 'ready') && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (status.kind === 'idle') void start();
                  else togglePlay();
                }}
                aria-label={status.kind === 'ready' && status.ended ? 'Replay' : 'Play'}
                className="flex h-16 w-16 items-center justify-center rounded-full bg-white/95 text-2xl text-slate-900 shadow-lg transition hover:scale-105"
              >
                {status.kind === 'ready' && status.ended ? <Icon d={ICON.replay} className="h-7 w-7" /> : <Icon d={ICON.play} className="ml-1 h-7 w-7" />}
              </button>
              <p className="max-w-md text-sm font-medium text-white/90">{title}</p>
            </>
          )}
          {status.kind === 'loading' && (
            <span className="h-10 w-10 animate-spin rounded-full border-4 border-white/30 border-t-white" aria-label="Loading" />
          )}
          {status.kind === 'elsewhere' && (
            <>
              <p className="max-w-sm text-sm">{status.message}</p>
              <button
                type="button"
                onClick={() => void start(true)}
                className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100"
              >
                Play here instead
              </button>
            </>
          )}
          {(status.kind === 'stopped' || status.kind === 'error') && (
            <>
              <p className="max-w-sm text-sm">{status.message}</p>
              {status.kind === 'stopped' && status.message.startsWith('Playback moved') && (
                <button
                  type="button"
                  onClick={() => void start(true)}
                  className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100"
                >
                  Play here instead
                </button>
              )}
              {status.kind === 'error' && (
                <button
                  type="button"
                  onClick={() => void start()}
                  className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100"
                >
                  Try again
                </button>
              )}
            </>
          )}
        </div>
      )}

      {/* Controls */}
      {status.kind === 'ready' && (
        <div
          className={cn(
            'absolute inset-x-0 bottom-0 z-40 bg-gradient-to-t from-black/80 to-transparent px-3 pb-2 pt-8 text-white transition-opacity',
            playing ? 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100' : 'opacity-100',
          )}
        >
          <input
            type="range"
            min={0}
            max={Math.max(duration, 1)}
            step={1}
            value={Math.min(time, duration || 0)}
            onChange={(e) => seek(Number(e.target.value))}
            aria-label="Seek"
            className="h-1 w-full cursor-pointer accent-brand-400"
          />
          <div className="mt-1.5 flex items-center gap-1 text-sm">
            <CtrlButton label={playing ? 'Pause' : 'Play'} onClick={togglePlay}>
              <Icon d={playing ? ICON.pause : ICON.play} />
            </CtrlButton>
            <CtrlButton label="Back 10 seconds" onClick={() => seek(time - 10)}>
              −10
            </CtrlButton>
            <CtrlButton label="Forward 10 seconds" onClick={() => seek(time + 10)}>
              +10
            </CtrlButton>
            <CtrlButton label={muted ? 'Unmute' : 'Mute'} onClick={toggleMute}>
              <Icon d={muted ? ICON.muted : ICON.volume} />
            </CtrlButton>
            <span className="ml-1 tabular-nums text-xs text-white/80">
              {fmt(time)} / {fmt(duration)}
            </span>
            <span className="flex-1" />
            <Dropdown
              label="Playback speed"
              size="sm"
              tone="dark"
              align="right"
              placement="up"
              value={String(speed)}
              buttonText={`${speed}×`}
              onChange={(v) => changeSpeed(Number(v))}
              options={SPEEDS.map((s) => ({ value: String(s), label: s === 1 ? 'Normal' : `${s}×` }))}
            />
            <CtrlButton label={fullscreen || pseudoFull ? 'Exit full screen' : 'Full screen'} onClick={() => void toggleFullscreen()}>
              <Icon d={fullscreen || pseudoFull ? ICON.exitFull : ICON.full} />
            </CtrlButton>
          </div>
        </div>
      )}
    </div>
  );
}

const ICON = {
  play: 'M8 5v14l11-7z',
  pause: 'M6 5h4v14H6zM14 5h4v14h-4z',
  replay: 'M12 5V1L7 6l5 5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z',
  volume: 'M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4z',
  muted: 'M3 9v6h4l5 5V4L7 9H3zm13.6 3 2.7-2.7-1.4-1.4-2.7 2.7-2.7-2.7-1.4 1.4 2.7 2.7-2.7 2.7 1.4 1.4 2.7-2.7 2.7 2.7 1.4-1.4z',
  full: 'M4 4h6v2H6v4H4zm10 0h6v6h-2V6h-4zM4 14h2v4h4v2H4zm14 0h2v6h-6v-2h4z',
  exitFull: 'M8 4h2v6H4V8h4zm6 0h2v4h4v2h-6zM4 14h6v6H8v-4H4zm10 0h6v2h-4v4h-2z',
};

function Icon({ d, className = 'h-5 w-5' }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d={d} />
    </svg>
  );
}

function CtrlButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="flex h-8 min-w-8 items-center justify-center rounded px-1.5 text-xs font-semibold hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
    >
      {children}
    </button>
  );
}

function fmt(seconds: number) {
  const s = Math.max(0, Math.floor(seconds || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** Both watermark layers are still rendered, sized and carry the viewer's name. */
function partsShown(wm: HTMLElement, name: string): boolean {
  const parts = Array.from(wm.children) as HTMLElement[];
  if (parts.length < 2) return false;
  for (const p of parts) {
    const cs = getComputedStyle(p);
    const r = p.getBoundingClientRect();
    if (cs.display === 'none' || cs.visibility !== 'visible' || Number(cs.opacity) < 0.05 || r.width < 20 || r.height < 10) {
      return false;
    }
    if (cs.color === 'rgba(0, 0, 0, 0)' || cs.color === 'transparent') return false;
    if (!p.textContent?.includes(name)) return false;
  }
  return true;
}

/** Visible enough to read, and actually on top of the video area. */
function isShown(el: HTMLElement, stage: HTMLElement): boolean {
  for (let node: HTMLElement | null = el; node && node !== stage.parentElement; node = node.parentElement) {
    const cs = getComputedStyle(node);
    if (cs.display === 'none' || cs.visibility !== 'visible' || Number(cs.opacity) < 0.9) return false;
  }
  const r = el.getBoundingClientRect();
  const s = stage.getBoundingClientRect();
  if (r.width < s.width * 0.9 || r.height < s.height * 0.9) return false;
  const z = Number(getComputedStyle(el).zIndex);
  return Number.isNaN(z) || z >= 20;
}

import { Ionicons } from '@expo/vector-icons';
import { ApiError } from '@lms/api-client';
import type { PlaybackGrant } from '@lms/shared';
import * as ScreenCapture from 'expo-screen-capture';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import YoutubePlayer, { PLAYER_STATES, type YoutubeIframeRef } from 'react-native-youtube-iframe';
import { learnApi } from '@/lib/api';
import { PLAYER_PAGE_URL } from '@/lib/config';
import { apiErrors } from '@/lib/errors';
import { Watermark } from './Watermark';

/** Extra height above and below the visible frame: YouTube's title bar and logo strip sit in it, out of view. */
const CROP = 80;

type Status =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ready' }
  | { kind: 'elsewhere'; message: string }
  | { kind: 'stopped'; message: string }
  | { kind: 'error'; message: string };

/**
 * Protected lesson player (Android):
 * - Screenshots and screen recording are blocked while it's on screen (FLAG_SECURE).
 * - The video ID is requested only on play, from the access-checked API (enrolled or free preview).
 * - One playing device per student, kept alive by heartbeats; "Play here instead" takes over.
 * - The YouTube player page is served by our own website (no third-party host), every
 *   tap and navigation inside it is blocked (no "Watch on YouTube" / share / suggested videos), and
 *   YouTube's own UI is cropped out of view. Our controls drive the player instead.
 * - Moving watermark with the student's identity, drawn natively on top.
 */
export function SecureVideoPlayer({
  lessonId,
  title,
  fullscreen,
  onFullscreenChange,
}: {
  lessonId: string;
  title: string;
  /** Controlled by the screen, which hides everything else while fullscreen. */
  fullscreen: boolean;
  onFullscreenChange: (fullscreen: boolean) => void;
}) {
  ScreenCapture.usePreventScreenCapture(`lesson-${lessonId}`);
  const window = useWindowDimensions();
  const playerRef = useRef<YoutubeIframeRef>(null);
  const grantRef = useRef<PlaybackGrant | null>(null);

  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [grant, setGrant] = useState<PlaybackGrant | null>(null);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [rate, setRate] = useState(1);

  const width = fullscreen ? window.width : window.width - 32;
  const height = fullscreen ? window.height : Math.round((width * 9) / 16);

  const start = useCallback(
    async (takeOver = false) => {
      setStatus({ kind: 'loading' });
      try {
        const g = await learnApi.startPlayback(lessonId, takeOver);
        grantRef.current = g;
        setGrant(g);
        setPlaying(true);
        setEnded(false);
      } catch (err) {
        if (err instanceof ApiError && err.code === 'PLAYING_ELSEWHERE') setStatus({ kind: 'elsewhere', message: err.message });
        else setStatus({ kind: 'error', message: apiErrors(err).message });
      }
    },
    [lessonId],
  );

  const halt = useCallback((message: string) => {
    grantRef.current = null;
    setGrant(null);
    setPlaying(false);
    setStatus({ kind: 'stopped', message });
  }, []);

  // Heartbeats keep this phone as the student's one active player.
  useEffect(() => {
    if (!grant) return;
    const t = setInterval(() => {
      learnApi.heartbeat(grant.playbackId).catch((err) => {
        if (err instanceof ApiError && err.status === 409) halt(err.message);
      });
    }, grant.heartbeatSeconds * 1000);
    return () => clearInterval(t);
  }, [grant, halt]);

  // Free the device slot and restore portrait when leaving.
  useEffect(
    () => () => {
      const g = grantRef.current;
      if (g) void learnApi.stopPlayback(g.playbackId).catch(() => undefined);
      void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => undefined);
    },
    [],
  );

  // Progress bar clock.
  useEffect(() => {
    if (!grant) return;
    const t = setInterval(async () => {
      const p = playerRef.current;
      if (!p) return;
      const [cur, dur] = await Promise.all([p.getCurrentTime(), p.getDuration()]).catch(() => [0, 0]);
      setTime(cur ?? 0);
      if (dur) setDuration(dur);
    }, 500);
    return () => clearInterval(t);
  }, [grant]);

  const toggleFullscreen = useCallback(async () => {
    const next = !fullscreen;
    onFullscreenChange(next);
    await ScreenOrientation.lockAsync(
      next ? ScreenOrientation.OrientationLock.LANDSCAPE : ScreenOrientation.OrientationLock.PORTRAIT_UP,
    ).catch(() => undefined);
  }, [fullscreen, onFullscreenChange]);

  // Android back button leaves fullscreen first.
  useEffect(() => {
    if (!fullscreen) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      void toggleFullscreen();
      return true;
    });
    return () => sub.remove();
  }, [fullscreen, toggleFullscreen]);

  const seek = (to: number) => {
    const t = Math.max(0, Math.min(duration || to, to));
    playerRef.current?.seekTo(t, true);
    setTime(t);
  };

  const showCover = status.kind !== 'ready' || !playing;

  return (
    <View style={[s.frame, { width, height }, fullscreen && s.fullscreen]}>
      {grant && (
        // Taller than the frame and shifted up: the 16:9 video fills the frame; YouTube's UI is cropped out.
        <View pointerEvents="none" style={{ position: 'absolute', top: -CROP, left: 0, width, height: height + CROP * 2 }}>
          <YoutubePlayer
            ref={playerRef}
            videoId={grant.videoId}
            width={width}
            height={height + CROP * 2}
            play={playing}
            playbackRate={rate}
            // Our own page hosts the player: YouTube needs a real web page (with a referrer) to play embeds.
            baseUrlOverride={PLAYER_PAGE_URL}
            initialPlayerParams={{ controls: false, modestbranding: true, rel: false, iv_load_policy: 3, preventFullScreen: true }}
            webViewProps={{
              // Never navigate anywhere (e.g. "Watch on YouTube"), and never hand links to the YouTube app.
              onShouldStartLoadWithRequest: (req: { url: string }) => req.url.startsWith(PLAYER_PAGE_URL) || req.url.startsWith('about:'),
              setSupportMultipleWindows: false,
              allowsLinkPreview: false,
            }}
            onReady={() => setStatus({ kind: 'ready' })}
            onChangeState={(state: PLAYER_STATES) => {
              if (state === PLAYER_STATES.PLAYING) {
                setPlaying(true);
                setEnded(false);
              } else if (state === PLAYER_STATES.PAUSED) setPlaying(false);
              else if (state === PLAYER_STATES.ENDED) {
                setPlaying(false);
                setEnded(true);
              }
            }}
            onError={() => setStatus({ kind: 'error', message: 'This video can’t be played right now.' })}
          />
        </View>
      )}

      {/* Tap the video to pause/play */}
      {status.kind === 'ready' && <Pressable style={StyleSheet.absoluteFill} onPress={() => setPlaying((p) => !p)} />}

      {grant && <Watermark lines={grant.watermark} />}

      {/* Cover: before play, while paused/ended (hides YouTube's own end screen), and messages */}
      {showCover && (
        <View style={[StyleSheet.absoluteFill, s.cover, status.kind === 'ready' && !ended ? s.coverDim : s.coverSolid]}>
          {(status.kind === 'idle' || (status.kind === 'ready' && !playing)) && (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={ended ? 'Replay' : 'Play'}
                onPress={() => {
                  if (status.kind === 'idle') void start();
                  else {
                    if (ended) seek(0);
                    setPlaying(true);
                  }
                }}
                style={s.bigPlay}
              >
                <Ionicons name={ended ? 'reload' : 'play'} size={30} color="#111" style={{ marginLeft: ended ? 0 : 3 }} />
              </Pressable>
              {!fullscreen && <Text style={s.coverTitle} numberOfLines={2}>{title}</Text>}
            </>
          )}
          {status.kind === 'loading' && <ActivityIndicator color="#fff" size="large" />}
          {(status.kind === 'elsewhere' || status.kind === 'stopped' || status.kind === 'error') && (
            <>
              <Text style={s.coverMsg}>{status.message}</Text>
              <Pressable
                style={s.coverBtn}
                onPress={() => void start(status.kind !== 'error')}
              >
                <Text style={s.coverBtnText}>{status.kind === 'error' ? 'Try again' : 'Play here instead'}</Text>
              </Pressable>
            </>
          )}
        </View>
      )}

      {/* Controls */}
      {status.kind === 'ready' && (
        <View style={s.controls}>
          <View style={s.track}>
            <View style={[s.trackFill, { width: `${duration ? Math.min(100, (time / duration) * 100) : 0}%` }]} />
          </View>
          <View style={s.ctrlRow}>
            <Ctrl icon={playing ? 'pause' : 'play'} label={playing ? 'Pause' : 'Play'} onPress={() => setPlaying((p) => !p)} />
            <Ctrl icon="play-back" label="Back 10 seconds" onPress={() => seek(time - 10)} />
            <Ctrl icon="play-forward" label="Forward 10 seconds" onPress={() => seek(time + 10)} />
            <Text style={s.time}>
              {fmt(time)} / {fmt(duration)}
            </Text>
            <View style={{ flex: 1 }} />
            <Pressable onPress={() => setRate((r) => RATES[(RATES.indexOf(r) + 1) % RATES.length]!)} style={s.rate} accessibilityLabel="Playback speed">
              <Text style={s.rateText}>{rate}×</Text>
            </Pressable>
            <Ctrl icon={fullscreen ? 'contract' : 'expand'} label={fullscreen ? 'Exit full screen' : 'Full screen'} onPress={() => void toggleFullscreen()} />
          </View>
        </View>
      )}
    </View>
  );
}

const RATES = [1, 1.25, 1.5, 2, 0.75];

function Ctrl({ icon, label, onPress }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={8} style={s.ctrl}>
      <Ionicons name={icon} size={20} color="#fff" />
    </Pressable>
  );
}

function fmt(seconds: number) {
  const sec = Math.max(0, Math.floor(seconds || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const ss = String(sec % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

const s = StyleSheet.create({
  frame: { backgroundColor: '#000', overflow: 'hidden', borderRadius: 12, alignSelf: 'center' },
  fullscreen: { position: 'absolute', top: 0, left: 0, borderRadius: 0, zIndex: 10 },
  cover: { alignItems: 'center', justifyContent: 'center', padding: 16, gap: 12 },
  coverSolid: { backgroundColor: '#0B1020' },
  coverDim: { backgroundColor: 'rgba(0,0,0,0.55)' },
  bigPlay: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverTitle: { color: 'rgba(255,255,255,0.9)', fontSize: 14, fontWeight: '600', textAlign: 'center' },
  coverMsg: { color: '#fff', fontSize: 14, textAlign: 'center', maxWidth: 320 },
  coverBtn: { backgroundColor: '#fff', borderRadius: 8, paddingHorizontal: 16, paddingVertical: 10 },
  coverBtnText: { color: '#111', fontWeight: '600' },
  controls: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 8, paddingBottom: 4, backgroundColor: 'rgba(0,0,0,0.45)' },
  track: { height: 3, backgroundColor: 'rgba(255,255,255,0.3)', borderRadius: 2, marginTop: 6 },
  trackFill: { height: 3, backgroundColor: '#5A86F0', borderRadius: 2 },
  ctrlRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ctrl: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  time: { color: 'rgba(255,255,255,0.85)', fontSize: 12, fontVariant: ['tabular-nums'], marginLeft: 4 },
  rate: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.15)' },
  rateText: { color: '#fff', fontSize: 12, fontWeight: '700' },
});

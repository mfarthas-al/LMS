// This package compiles without DOM/Node typings; URL is a runtime global in browsers, Node and React Native.
declare const URL: new (input: string) => {
  hostname: string;
  pathname: string;
  searchParams: { get(name: string): string | null };
};

const ID = /^[A-Za-z0-9_-]{11}$/;
const HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
  'youtu.be',
]);

/**
 * Pulls the 11-character video ID out of any common YouTube link
 * (watch?v=, youtu.be/, /embed/, /shorts/, /live/) or a bare ID. Returns null if it isn't one.
 */
export function parseYouTubeId(input: string): string | null {
  const value = input.trim();
  if (ID.test(value)) return value;

  let url: InstanceType<typeof URL>;
  try {
    url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    return null;
  }
  if (!HOSTS.has(url.hostname.toLowerCase())) return null;

  let candidate: string | null = null;
  if (url.hostname.toLowerCase() === 'youtu.be') {
    candidate = url.pathname.split('/')[1] ?? null;
  } else if (url.pathname === '/watch') {
    candidate = url.searchParams.get('v');
  } else {
    const [, kind, id] = url.pathname.split('/');
    if (kind && ['embed', 'shorts', 'live', 'v'].includes(kind)) candidate = id ?? null;
  }
  return candidate && ID.test(candidate) ? candidate : null;
}

export function youTubeThumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

import Constants from 'expo-constants';

/**
 * During development the app is loaded from the laptop running `expo start`, so that same machine
 * also runs the API (:4000) and website (:3000). Using its address means no IP is hard-coded and
 * it keeps working when the laptop gets a new Wi-Fi address. Production builds set the EXPO_PUBLIC_* vars.
 */
function devHost(): string | undefined {
  const hostUri = Constants.expoConfig?.hostUri ?? (Constants as { expoGoConfig?: { debuggerHost?: string } }).expoGoConfig?.debuggerHost;
  return hostUri?.split(':')[0];
}

const host = devHost() ?? '10.0.2.2'; // Android emulator → host machine

export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? `http://${host}:4000/api/v1`;

/** Our website's origin: YouTube sees the lesson player as embedded on our site. */
export const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL ?? `http://${host}:3000`;

/**
 * YouTube refuses embeds on pages opened by bare IP address ("This video is unavailable"), but
 * accepts host names. In development the laptop is reached by IP, so the player page is loaded via
 * nip.io, a public DNS name that resolves `10.1.2.3.nip.io` back to 10.1.2.3 (still the laptop).
 * Production builds set EXPO_PUBLIC_WEB_URL to the real website domain, so this isn't used there.
 */
const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;
const playerHost = !process.env.EXPO_PUBLIC_WEB_URL && IPV4.test(host) ? `http://${host}.nip.io:3000` : WEB_URL;

/** First-party page that hosts the YouTube player for the app (apps/web/public/embed/youtube-player.html). */
export const PLAYER_PAGE_URL = `${playerHost}/embed/youtube-player.html`;

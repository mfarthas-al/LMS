# Security baseline

## Authentication
- Passwords hashed with **argon2id**. Never logged.
- Access token: 15 min. Refresh token: 30 days, **rotated on every use**, stored **hashed** per device (`Session`).
  Reusing an old refresh token revokes all sessions for that user.
- Web: tokens in `httpOnly; Secure; SameSite=Lax` cookies (not readable by JS).
- Mobile: tokens in `expo-secure-store` (Android Keystore), never AsyncStorage.
- Refresh tokens are opaque (`<sessionId>.<random>`), stored as SHA-256. A replay of the previous token within
  30 s is treated as a two-tab race (`REFRESH_RACE`, nothing revoked); after that it revokes every session.
- Every authenticated request re-checks the session and loads role / verification state from the DB, so
  logouts, disabled accounts and role changes apply immediately.
- `MAX_ACTIVE_DEVICES_PER_STUDENT` limits account sharing: signing in on another device signs out the least recently used one.
- Login: 30 requests/min per IP (schools and mobile carriers share IPs) plus a per-account lockout after
  5 wrong passwords for 15 minutes. Unknown emails get the same error and similar timing as wrong passwords.
- Admin-created accounts get a random temporary password, shown once, that must be changed at first sign-in.

## Authorisation
- **Deny by default**: every API route requires a valid JWT unless explicitly marked `@Public()`.
- Role checks with `@Roles()`; ownership checks in services (a teacher edits only their own courses).
- Next.js middleware redirects are UX only — the API is always the gate.

## Payments
- PayHere notify: verify `md5sig`, merchant ID, amount and currency against the stored order before granting access.
- Gateway reference is `UNIQUE` → a webhook delivered twice cannot grant twice.
- Payment status change + enrollment creation happen in **one DB transaction**.
- Prices always come from the database, never from the client.
- Every approval/rejection is written to the append-only `AuditLog`.

## Files (payment slips)
Uploads are small and checked before they are stored (`apps/api/src/modules/payments/manual/slip-inspector.ts`):
- **Real type from the file's bytes** — JPG, PNG or PDF only; the file name and browser-sent type are ignored.
- **Small limits:** photos ≤ 2 MB, PDFs ≤ 1 MB (request size is capped at 2 MB before the body is read).
  Photos are shrunk in the browser to 1600 px JPEG first (typically 100–500 KB), which also strips hidden
  metadata such as GPS location.
- **Images:** pixel dimensions read from the header; anything over 6000 px a side is rejected ("image bombs").
- **PDFs:** rejected if password-protected, over 5 pages, or containing active content — JavaScript, launch
  actions, embedded files, form submission/import, XFA, rich media. Compressed streams are decompressed (capped
  at 16 MB to stop "zip bombs") and scanned too, and `#xx`-escaped names are decoded first.
- **Abuse limits:** 30 uploads/min per IP, 10 slips per student per day, one pending slip per course, and the
  same file (SHA-256) can't be submitted twice.
- **Storage & viewing:** files live outside the web root under random keys and are only served by an API route
  after an access check (the student who uploaded it, or an admin), with `Content-Security-Policy: sandbox`,
  `nosniff` and `no-store`, so a file can't run scripts on our origin.
- Production: move storage to a private S3/R2 bucket; consider adding a malware scan (e.g. ClamAV) on upload.

## Video protection (YouTube)
What is enforced (`apps/api/src/modules/video-access`, `apps/web/src/components/video-player`):
- Teachers must upload videos as **Unlisted**. Lesson saves check the video through YouTube oEmbed
  (Private / deleted / embed-disabled videos are rejected).
- The YouTube ID never appears in page HTML, URLs or the course outline API. It is released only by
  `POST /learn/lessons/:id/playback` after an access check: published course **and** (active enrollment
  **or** free-preview lesson). The course's teacher and admins can always preview.
- **One playing device per student.** Each play holds a Redis slot kept alive by 5 s heartbeats (freed after 20 s without one). Starting on
  another device is refused unless the student chooses "Play here instead", which stops the first device within about 5 seconds.
  (Separately, students can be signed in on at most `MAX_ACTIVE_DEVICES_PER_STUDENT` devices.)
- **Locked-down player:** YouTube controls off; the iframe has `pointer-events: none` and `tabindex=-1`, so its
  title, logo, "Watch on YouTube", share and suggested-video links can't be clicked. Our own controls drive it
  through the IFrame API. Pause/end states are covered by our own screen. Right-click and drag are disabled.
- **Fullscreen is our frame, not YouTube's,** so the watermark stays visible in fullscreen.
- **Watermark:** name, email (or phone), short account code and the current time, in a block that jumps to a
  random position every 4 s, plus a faint full-frame pattern. Any screen/phone recording identifies the account.
- **Tamper stop:** if the watermark is removed, hidden or shrunk, or the iframe is made clickable, playback is
  destroyed and a `video.tamper` audit entry is written. Every grant is audited as `video.play`
  (account, lesson, time, IP), so a leaked recording can be matched to the account and session.

**Known limits (cannot be fixed while videos are on YouTube):**
- The browser must receive the video ID to play it, so a technical user can still find it with dev tools
  and open the Unlisted video directly on YouTube.
- No web page can block screen recording or a phone camera. The watermark makes such leaks traceable.

For real protection (encrypted streams, no reusable link, watermark burned into the stream, blocked screen
capture on supported browsers), move to a DRM video host such as **VdoCipher**, **Bunny Stream** (MediaCage)
or **Mux**. Only `VideoAccessService.start` and the player component need to change.
- Mobile app (later): Android `FLAG_SECURE` blocks screenshots/recording; iOS can detect capture and hide video.

## Platform
- Helmet security headers on the API; CSP, HSTS, `frame-ancestors 'none'` on the web app.
- Global rate limiting (stricter on auth routes).
- Env validated at boot — the API refuses to start with missing or weak secrets.
- Errors never return stack traces to clients.
- CI runs `pnpm audit --audit-level=high` and gitleaks secret scanning; Dependabot keeps deps updated.
- Vulnerable transitive packages are pinned to patched versions with `pnpm.overrides` in the root
  `package.json` (multer, body-parser, lodash, glob, tmp, picomatch, cross-spawn, @xmldom/xmldom, postcss).
  Each pin stays within the major version the parent package expects. Remove a pin once the parent ships
  the fix itself.
- Known gap: the Expo SDK 52 mobile toolchain (`@expo/cli`, `expo-asset`) depends on `tar` 6 and
  `image-size` 1. The fixes are in new major versions it can't use, so they will be resolved by upgrading
  the Expo SDK. These packages run only on developer/build machines, not in the API, web app or mobile app.
- Containers run as non-root.

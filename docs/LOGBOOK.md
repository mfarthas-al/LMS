# LMS logbook

A running record of what has been built. **Newest entries at the top.** One entry per piece of work:
what was done, in plain words, and where it lives. Add an entry every time something is built,
changed or deployed.

> Working name: **LMS**. The final product name is still being chosen. Once it is, we design a
> proper logo and replace "LMS" across the web app, the mobile app and the emails.

---

## 2026-12-17 — CI build fixed (unused Fraunces font removed)

- After the lint fix, CI's `next build` failed in next/font: Google Fonts returned a Fraunces font
  link without a file extension, which Next.js 15.5 can't parse ("Cannot read properties of null").
  It had also failed once locally. Fraunces was only loaded by the home page route for a serif
  heading style we no longer use (headings are bold Inter), so it is no longer loaded at all.
  No visible change. Inter (the main font) still comes from Google at build time.

## 2026-12-17 — CI fixed (English subject check, finance test types)

- GitHub CI "build" had been failing on lint since the finance work (b0d0705). Two causes:
  - `isEnglishLanguageSubject` in packages/shared had a real backspace character where the regex
    needed `\b`. Besides failing lint, the check never matched, so English Language subjects were not
    treated as open to every medium. Now `/^\s*english\b/i` (matches "English", "English Literature").
  - apps/api finance.service.spec.ts used `any` in its fake database (11 lint errors); now typed.
- Ran CI's steps locally: typecheck, lint, test and build all pass.

## 2026-12-17 — Paid / Free switch for unit prices

- The unit form no longer says "0 = free unit". It has an animated **Paid | Free** switch: a pill
  slides across and turns from ocean (Paid) to green (Free). Arrow keys work too.
- **Paid** shows the **Amount (LKR)** box, which must be above 0 ("Enter a price above 0, or choose
  Free"). **Free** hides it and says "Every signed-in student can watch this unit." The box and note
  fade in when switching. Switching back to Paid keeps the amount typed before.
- New units start as Paid; existing Rs. 0 units open as Free. Same field underneath (price 0), so no
  API or database change.

## 2026-12-17 — Teachers type the unit number

Client request: teachers upload units out of order (Unit 8 first, then Unit 5), but units were
numbered 1, 2, 3 by the order they were added, so "Unit 8" showed as "Unit 1".

- The Add unit / edit form now has its own **Unit number** box next to **Unit name** (pre-filled
  with the next free number). Units are listed by that number, so Unit 5 added after Unit 8 goes
  above it. Gaps are fine (Units 5 and 8 only).
- Each number can be used once per subject ("Unit 8 already exists"). Deleting a unit no longer
  renumbers the others. The up/down arrows and "Move unit to" menu for units are gone; lessons keep
  theirs and are still numbered 1, 2, 3 within a unit.
- The name box still refuses a typed number ("Unit 05 - Gases"), now with the message "put it in the
  Unit number box".
- No database change: the existing unit position is now the teacher's number, so current units keep
  the numbers they already show. Students see the real number on the subject page, lesson player
  (lessons as 8.1, 8.2), checkout, payments and handouts. The learn API now returns `number` for each
  unit. Old app versions that call "reorder units" swap the same numbers around.
- History shows number changes as "moved “Algebra” from Unit 8 to Unit 3".
- Mobile app (teammate): it should show `unit.number` (already in the course detail response, and now
  in the lesson outline) instead of counting 1, 2, 3.

## 2026-12-15 — "Back to home" button on the sign-in pages

- After signing out you land on the sign-in page, which had no clear way back to the home page
  (only the small LMS logo). Sign-in, sign-up and password pages now show a white
  **← Back to home** button at the top right, on both desktop and phone.

## 2026-12-15 — "How it works" redesigned as a journey

- The three steps on the home page are now a path instead of three equal white cards: a dashed
  line joins three round icons (search, play, phone). Step 3 is coral as the finish line; steps 1
  and 2 are ocean. Each has a small number badge and a "Step 1/2/3" label.
- Shorter wording, in the style of big tutoring sites like Preply (outcome titles, one short line
  each, no sign-up details, no O/L or A/L): "Start learning in three steps" — Find your subject,
  Start learning, Learn anywhere.
- A coral **Start free** button under the steps (hidden for signed-in visitors), so a reader who
  finishes the steps has something to click.
- On phones the line runs down beside the circles. Steps still slide in one after another.

## 2026-12-15 — The last 10 home page 3D images

- All 15 images from `docs/requirements/home-page-images.md` are now on the home page. The new 10
  were trimmed, resized and saved as WebP in `apps/web/public/home/` (48–86 KB each, from about
  1.5 MB PNGs).
- **Stream panel:** Bio Science, Commerce, Arts, Technology and O/L each show their own picture,
  like Physical Science already did. A stream's tab only appears once it has subjects.
- **Feature cards:** Web and Android, Pay by bank slip, Units and lessons and News from your
  teachers show their 3D picture instead of a line icon; it tilts slightly on hover.
- **Final section:** a floating graduation cap above "Create a free account".
- The pictures are decorative, so screen readers skip them. Checked on desktop and phone width
  (no sideways scrolling).

## 2026-12-15 — Public subject pages, privacy policy and terms (NAV-3, OTH-1)

- **Public subject pages:** `/courses` (search, grade/stream filter, pages) and `/courses/[id]`
  (outline, free previews, unit prices, buy-all price) work without signing in. Server-rendered,
  with per-subject titles for search engines and link previews. Buttons lead to sign-up or sign-in
  and back to the student's own subject page; signed-in students are sent there straight away.
  API: `GET /public/courses` and `GET /public/courses/:id` reuse the catalogue with a guest viewer
  (no personal data, never video IDs). Every home page subject link now opens these pages.
- **Privacy policy (`/privacy`) and terms of use (`/terms`)**, linked in the footer and on sign-up.
  Written from what the code actually stores and who can see it. Contact line is generic until a
  contact email or WhatsApp number is chosen (`LEGAL_CONTACT` in features/public/Legal.tsx). Needs a
  check by the owner or a lawyer.
- **Consent at sign-up:** a required "I agree to the terms and privacy policy" tick box (parent or
  guardian for under-18s). Stored as `User.termsAcceptedAt` (migration
  `20261215120000_terms_consent`). The API accepts sign-ups without it for older mobile apps.
- Sign-up now honours `?next=` like sign-in; the save heart on subject cards is hidden for visitors.

## 2026-12-15 — Fixes from the audit (part 2, logged-in testing)

Local only, not released yet.

- **Rejected slips can be sent again (CR-1):** the same slip file is refused only while another
  payment using it is pending or approved. Migration `20261215100000_slip_reupload` swaps the
  unique index for a plain one.
- **Two slips at once (CR-2):** the duplicate checks and the save run in one transaction under
  advisory locks (per student + subject, then per file).
- **Slip date (CR-5):** the date paid is stored as midnight in Sri Lanka, not the server's time zone.
- **Lockout (CR-4):** 5 wrong passwords lock that account only from that IP address, so a stranger
  can't lock a student out; a backstop of 50 failures from all addresses still locks the account.
- **Super admin (CR-3)** can open the teacher students and overview pages, like admins.
- **Checkout:** with no bank details the upload form is replaced by a clear message (LI-1); typing
  less than the price shows a warning before sending (LI-4).
- **Browse subjects:** when "For my grade" finds nothing, a button shows the matches in other
  grades and mediums (LI-2). Help centre no longer promises a buy-all discount (LI-5).
- **Admin overview** counts active teachers only and links to "N waiting for approval"; Users has a
  "Teachers waiting for approval" filter (LI-6).
- Show-password button on every password box (UI-8); the hero's coral accents are hidden on phones
  (UI-4); signed-out pages no longer call /auth/me and /auth/refresh (UI-10): middleware keeps a
  readable `signed_in` hint cookie in step with the session cookies.
- Tests: login-lockout.spec.ts (lockout and slip date).

## 2026-12-15 — Local test accounts for the audit (part 2)

- `pnpm prisma:seed:audit` (apps/api) creates or resets six local-only accounts: two students,
  two teachers (each with one draft subject, so one can try editing the other's), an admin and a
  super admin. Every run sets new random passwords and writes them to
  `apps/api/prisma/audit-accounts.local.txt`, which git ignores. Refuses to run in production.
- Local sign-in needs Redis: start Docker Desktop, then
  `docker compose -f infra/docker/docker-compose.yml up -d redis` (the full `pnpm infra:up`
  currently fails pulling the `minio/mc` image).

## 2026-12-13 — Fixes from the website audit (part 1, public pages)

Local only, not released yet.

- **Phones:** the stream section no longer runs off the screen, so "View subject" can be tapped
  (UI-1); the home page has a menu button for Free classes, Streams, Teachers and FAQ (NAV-2);
  footer links and "View subject" are bigger tap targets; the search box hint fits.
- **Sign-in keeps where you were going:** a search or filter (e.g. /student/courses?q=Physics)
  survives the trip through the login page (BUG-1).
- **Stream links:** "Browse A/L Physical Science" etc. open Explore already filtered to that stream
  (NAV-1); the "Popular" chips search the subject within its level straight away (BUG-3).
- "Most purchased" renamed "Popular in this stream", without "0 students enrolled" (BUG-5). Free
  classes: arrows only when there are more cards than fit (BUG-4), and a message when a level has
  none (UI-3). "Teach with us" pre-selects Teacher on the sign-up form (NAV-5).
- Browser-tab icon and robots.txt (signed-in areas kept out of search engines).
- **Teachers need approval (SEC-1):** a teacher who signs up is created switched off and gets no
  session; the sign-up page says the team will check the account. Signing in before then says
  "waiting for approval" instead of "disabled". In Admin → Users they show as "Waiting for approval"
  with an Approve button (the existing enable switch, logged as "approved a teacher account").
  Students still go straight in; teachers created by an admin are unaffected; the mobile app only
  signs up students. Tests: teacher-approval.spec.ts.
- Checked already in place: the real visitor IP is used for rate limits behind the proxy (SEC-3);
  sign-in has a stricter limit plus a per-account lockout (SEC-4); sign-up can only create
  students or teachers.

## 2026-12-13 — Checkout stuck on "Loading…" fixed

- On the live site the checkout page never finished loading. No bank account had been saved there,
  so the API answered with an empty body, which the app read as "still loading". The API client now
  treats that as "no bank details", and checkout shows "Bank details haven't been set up yet" with
  Submit turned off. Students can pay once the super admin saves the account in Admin → Settings.

## 2026-12-11 — Teacher earnings, finance and Explore by stream

Released 2026-12-12 (merged into main, commit c3b9bb4; Render and Vercel deployed, live database
updated). From the "LMS Feature
Proposal" PDF; instalments and messaging are left for later.

- **Teacher share:** every teacher gets **80%** by default. The super admin can set a different share
  per teacher and per subject (a subject's own share wins). The share is taken from the full price;
  gateway or bank charges are recorded as expenses. When a slip is approved, the teacher, the share %
  and the rupee amount are **saved on the payment**, so changing a share later never changes past
  figures. Existing approved payments were filled in at 80%.
- **Teachers** (new "Money" menu): **Earnings** (students paid, your share, paid to you, balance due,
  a monthly chart and earnings by subject), **Payments** (only their own subjects, filters by status,
  subject, dates and search, CSV export) and a **printable statement** (save as PDF from the print
  dialog). A strip on the teacher dashboard shows this month's share and the balance due.
- **Super admin only** (new "Finance" menu; other admins keep slip review and don't see it):
  - **Overview:** gross income (approved payments only), teachers' share, commission, expenses,
    net profit, paid to teachers and due to teachers, a monthly chart, per-teacher and per-subject
    tables, share editing, CSV export.
  - **Teacher payouts:** record money sent to a teacher. Payouts can't be edited or deleted; a
    mistake gets a correcting entry (negative or positive) linked to the original.
  - **Expenses:** categories (hosting, video, staff, marketing, bank charges, other), optional receipt
    (JPG, PNG or PDF, checked like payment slips), edit, delete (hidden, kept for the books), CSV.
  - **Teacher statement:** the same printable statement for any teacher.
  - Every finance action is in the activity log; those entries are hidden from regular admins and
    from subject activity that teachers see.
- **Rules:** due to teacher = everything earned − everything paid (all time); commission = gross −
  teachers' share; net profit = commission − expenses. Reports use Sri Lanka dates.
- **Explore:** filter by grade or A/L stream, and sort by **most popular** (students with access,
  the default), newest, price or name. **My subjects** is grouped by grade / A/L stream, sortable by
  name or how much is watched.
- New tables `TeacherPayout` and `Expense`, new share columns on users, subjects and payments
  (migration `20261212100000_teacher_finance`). 10 new tests (the money rules, a teacher seeing only
  their own figures, share snapshot, Sri Lanka dates); 108 API tests pass.
- Checked in the browser (test database): as the super admin, a test payout of Rs. 2,000, a −500
  correction and a Rs. 1,500 hosting expense all updated the overview, and Nimal's statement showed
  earned 5,200 / paid 1,500 / due 3,700. As the teacher, Earnings and Payments showed the same
  figures and the admin finance routes were refused. As a student, the stream filter and My subjects
  grouping worked. Fixed on the way: pop-up forms sat under the top bar on phones, and filter
  dropdowns opened behind the subject cards.

## 2026-12-11 — Vercel deploys fixed (skip rule)

- The live site still showed the old ocean-blue design: Vercel's "skip this build" rule compared
  against the wrong commit and skipped real changes. The rule now compares with the last deployed
  commit. Pushed to main (commit 287bd2e); the live site shows the white cards design.

## 2026-12-11 — Video lengths and watching progress

Released 2026-12-12 with the finance work (commit c3b9bb4).

- **Video lengths:** read from the YouTube Data API (`YOUTUBE_API_KEY`, optional). Looked up when a
  teacher saves a lesson; older lessons are filled in the next time their subject is opened. Without
  a key the player reports the length the first time someone watches. Shown on lessons (4:05),
  units, subject pages and subject cards.
- **Progress (students only):** the player sends the parts of the video really played with each
  heartbeat (every 5 s). Skipping ahead doesn't count, and the server ignores claims of watching
  faster than 2× real time. A lesson is **complete at 90% watched** and stays complete.
- Students see a tick on watched lessons, a small bar on part-watched ones, "3 of 12 watched" on the
  subject page, lesson page and My subjects cards, and a **Continue watching** row on the dashboard.
  Lessons **resume** where the student stopped.
- Teachers and admins don't see students' progress yet (decided: students only for now).
- New table `LessonProgress` and column `Lesson.durationSeconds` (migration
  `20261211120000_lesson_progress`). 13 new tests; 99 API tests pass.
- Render: `YOUTUBE_API_KEY` must be set in the API's environment settings there too.
- Checked in the browser as a demo student: progress recorded while playing, skipping ahead not
  counted, completion at 91% with the "Watched" badge appearing live, resume from the last
  position, and Continue watching on the dashboard.

## 2026-12-11 — Render build fixed (pnpm install)

- Render's API build started failing: its global npm folder became read-only, so
  `npm install -g pnpm` stopped working. The build now installs pnpm into a `.tools` folder
  inside the project and the start command uses that copy. Pushed to main (commit 4baecaf).
- Render takes its build and start commands from the dashboard (Settings), not from render.yaml,
  so the new commands were pasted there as well. Deployed; the live API health check is OK.

## 2026-12-10 — Grade, medium and address on sign-up; printed handouts by post

**Local only, branch `feat/student-feed`, tested on the Neon `dev` database — not released.**

- **Sign-up** now asks for full name, email, password, **mobile number** and **gender** (everyone),
  and for students also **grade** (Grade 1-11, or A/L), **A/L stream** (A/L only) and **medium**
  (Sinhala / Tamil / English). Grades 10 and 11 see O/L subjects; grades 1-9 see their own grade.
- **Grade moves up by itself** every January. After grade 11 a student becomes A/L and is asked for
  their stream the next time they sign in.
- **Complete your profile:** accounts that don't have these details yet (made before this change,
  Google sign-ups later, or the mobile app until it's updated) are asked once, right after signing in.
- **Profile page:** name, phone, gender, grade, stream and medium can be changed; students can add a
  **postal address** (street, area, city, district from the 25 districts, postal code). Only the
  student and staff see it, and the activity trail records that it changed, never the address itself.
- **Right subjects for each student:** "For you" cards and Explore's new **For my grade** filter
  show subjects of the student's grade (A/L: their stream or common subjects) in **their medium**.
  The English language subject shows for every medium. "All subjects" still shows everything.
- **Subjects for grades 1-9:** teachers can pick Grade 1-9 as well as O/L and A/L. Grade 1-9
  subjects have no exam year ("Maths · Grade 7 · Tamil"). Announcements and seminars can also be
  aimed at one grade.
- **Printed handouts:** a teacher ticks **Printed handout** on a unit. A student who owns that unit
  sees **I need the handout**. Without an address they're told to add one in their profile (and are
  brought back afterwards). The address is copied onto the request. Teachers (their subjects) and
  admins (all) get a **Handouts** page: requests to post, oldest first, with address and phone,
  **Mark as posted**, **Copy address** and **Print list**. The student then sees "posted on …".
  Postage is free for now (no payment step).
- Database: migration `20261210170000_student_profile` (user details and address, unit handout flag,
  handout requests). Existing A/L students keep A/L; O/L students are asked for grade 10 or 11.
- API: `GET/PATCH /me/profile`, `POST /me/details`, `POST/DELETE /units/:id/handout`,
  `GET /handouts`, `POST /handouts/:id/posted`, `GET /catalog/courses?forMe=true`.
- **Form polish:** errors show after the first "Create account" and then disappear by themselves as
  soon as each field is right (also on Complete your profile, Personal details and Postal address).
  Gender, grade, medium, stream and district use a new styled dropdown that matches the text fields
  (rounded white menu, sky highlight, coral tick, notes like "O/L subjects" under grade 10 and 11,
  keyboard and type-to-jump support, opens upwards when there's no room below).
  The same dropdown now replaces every plain one in the app: subject form (teacher, grade/level,
  stream, medium), "Who is it for?" on announcements, role when creating a user, the activity and
  "My students" filters, the small "Move to…" pickers on units and lessons, and the video speed
  picker (dark version, opens upwards).
- 17 new tests (86 in total). The mobile app still signs up the old way and works; its users are
  asked for the new details on the website until the app gets the same form.

## 2026-12-10 — "For you" on the student dashboard: new lessons and seminars

**Local only, branch `feat/student-feed`, tested on the Neon `dev` database — not released.**
Students no longer have to open Announcements to find out what's new for them.

- **New lessons for their grade.** When a teacher publishes a lesson with a video (or publishes a
  whole subject), students whose level matches (O/L, or A/L with the same stream), and students who
  own that subject, get a card on their dashboard: "2 new lessons" / "New subject", the subject, the
  newest lessons (with numbers like 3.4) and a link. No dates to fill in — it happens on publish.
- **Seminars / special classes.** Announcements now have a type: *Announcement* or *Seminar / special
  class*. A seminar has a date, a start time (Sri Lanka time) and an optional join link (https only).
  Upcoming seminars show as dark cards on the dashboard with "Today" / "Tomorrow" / "In 3 days", and
  on the calendar (coral marks on the day, list of upcoming seminars beside it).
- **Who it's for.** Every announcement or seminar can be for everyone, O/L only, A/L only, or one A/L
  stream. Students only see the ones meant for them (announcements page, dashboard and calendar);
  teachers and admins see all, with a "who it's for" label.
- **Close a card.** Every card has a ✕. A closed seminar stays closed; a closed subject card only
  comes back if more lessons are published later. Lesson cards also go away by themselves after
  14 days.
- Database: lessons record when they first went live (`publishedAt`, filled in for existing lessons);
  announcements gain type, date, link and audience; a new table remembers closed cards.
  Migration `20261210150000_student_feed`.
- API: `GET /me/feed` and `POST /me/feed/dismiss` (students); `GET /announcements?kind=SEMINAR&from=…`.
- 7 new tests (69 in total).

## 2026-12-10 — Save icon is a bookmark

**Released 2026-12-10.** "Save subject" now uses a bookmark icon like Instagram's save (outline, filled
dark blue when saved) instead of a heart. Same icon on the subject cards, the "Saved" menu item, the
Saved page and the dashboard tile; the help text says "save icon" instead of "heart".

## 2026-12-10 — Subject search only on the dashboard

**Released 2026-12-10.** The "Search your subject here…" box at the top used to show on every page
(announcements, payments, profile…). It now shows only on the dashboard. Pages that need a search
(subjects, users, payments, students, activity) keep their own search box.

## 2026-12-10 — Back to the "white cards" design

**Released 2026-12-10.** The 60/30/10 colours were undone (one revert commit), so the app is back to
the "white cards" look (tag `design-v1-white-cards`): white sidebar and banners, ocean main buttons.
The 60/30/10 version is still kept; `docs/design-versions.md` says how to bring it back.

## 2026-12-10 — App colours rebalanced to 60/30/10

**Released 2026-12-10.** The first redesign (below) turned out mostly white, so the colours were
rebalanced to the 60/30/10 rule: sky backgrounds and tiles (60%), solid ocean sidebar and dashboard
banners (30%), coral main buttons (10%). White is kept for forms, tables and lesson text.

- The previous "white cards" look is kept as git tag `design-v1-white-cards`; how to switch back is
  in `docs/design-versions.md`. Before/after screenshots are in `docs/screenshots/`.

## 2026-12-10 — Home page look for every page

**Released 2026-12-10** together with the 60/30/10 colours above (tag `design-v1-white-cards` is
this version on its own).

- The client approved the home page design, so the whole app now uses it: sky background, ocean
  blue for structure and headings, coral for the main action and small accents, bold tight headings,
  large soft white cards (2rem corners, faint ring, no heavy shadows), round pill buttons and inputs.
- Done at the design-system level (colours, corners, buttons, cards, inputs, badges, stat tiles,
  empty states), so every page follows it.
- Sidebar is a floating white panel with an ocean pill and coral dot for the current page; the top
  search, bell and profile are frosted pills like the home menu.
- Dashboards (student, teacher, admin) open with a home-style welcome card with floating shapes and
  an ocean panel with the 3D books; main buttons are coral.
- Sign-in and sign-up: sky page, ocean panel with the 3D art, form on a white card.
- Page sections rise in gently when a page opens (off for people who turn on "reduce motion").
- Teacher checklist text updated for subjects ("Level, exam year, subject and medium").

## 2026-12-10 — Features document (PDF)

- `docs/LMS-features.pdf`: a 7-page, non-technical list of everything the platform does, for the
  proposal. It covers who uses it, features by role, protection, every validation rule, all 54
  server functions grouped as features, what is only partly done (screens not yet connected to the
  server), and open decisions.

## 2026-12-10 — "Course" becomes "Subject", with an automatic name

**Released 2026-12-10** (merge `984ba1d`).

- The website now says **"Subject"** instead of "Course" everywhere students, teachers and admins
  read it: "New subject", "My subjects", "Browse subjects", "Units" (was "Course content"), help
  text and error messages. Inside the code and database it is still called "Course".
- **No more title box.** The subject form asks for Level (and stream), Exam year, Subject and Medium,
  all now required, and builds the name itself, e.g. **"ICT · O/L 2027 · Sinhala"**. A live preview
  shows the name before saving. Editing any of the four updates the name.
- Changing the exam year (2027 → 2028) only changes the name; units, lessons, videos, prices and
  students stay as they are.
- Database migration `20261210130000_subject_names` rebuilds the names of existing courses that have
  all four fields. Courses missing one keep their old name until they are edited.
- Demo data: exam years are now plain years (2026, 2027, 2028).
- 2 new tests (name building).
- Parked for later: per-batch "Duplicate subject" for overlapping years.

## 2026-12-10 — Automatic unit and lesson numbers

**Released 2026-12-10** (merge `984ba1d`).

- Units and lessons are **numbered automatically** from their order: "Unit 1", "Unit 2"…, and
  lessons as "1.1", "1.2"… Moving something renumbers everything straight away.
- Teachers **can't type numbers** into titles. "Unit 1 — Algebra", "Lesson 3: Limits", "Chapter 2 …"
  or "2. Graphs" are refused with "Leave out the number — they are numbered automatically".
  Ordinary titles such as "Unit circle", "1st law of motion" or "2.5 Kinematics" are fine.
- Course editor: a **"Move to"** picker on every unit and lesson jumps straight to any place
  (e.g. lesson 1 → 4). The up/down arrows stay too.
- Numbers shown on the course page, the lesson player outline, checkout, "My payments" and admin
  payments (e.g. "Unit 2 · Data Representation").
- Deleting a unit or lesson closes the gap (1, 2, 3 stays 1, 2, 3).
- Database migration `20261210120000_renumber_positions` tidies existing positions to 1, 2, 3…
  (the demo data started at 0). It changes no titles.
- 3 new tests (typed numbers, renumbering after a delete).

## 2026-12-10 — Sell units one by one (client change)

**Released 2026-12-10** (merge `e377c3e`, plus fix `3c69b80`). Render applied the database change by
itself; existing courses now have their old price shared across their units (e.g. Combined Maths:
3 units × Rs. 1,167). Checked live: unit prices on the home page, and the sign-in protection on
catalog, checkout and slip upload. The signed-in flows (adding a priced unit, buying one unit or
all units, approving) still need a test with real accounts.

- A course is now a **subject package** (e.g. "O/L ICT — 2027 (Sinhala)"). Its **units are what
  students buy**, each with its own price. 0 means a free unit.
- The course form has a **"Buy all units" discount %** instead of a price. The course price is
  worked out automatically: all units together, minus the discount.
- Course editor: each unit has a price field, and the header shows the "all units" price.
- Student course page: every unit shows **Buy · Rs. X**, Owned, Free or Slip in review. The side
  card offers **"Buy all units"** with the saving shown. Students who own some units only pay for
  the rest.
- Checkout handles one unit or all remaining units. Admin approval opens exactly what was paid for.
- Student and admin payment lists show which unit each slip was for.
- Catalog and home page show "from Rs. X / unit".
- Free units (price 0) open to every signed-in student.
- Database migration `20261210100000_unit_pricing`: discount on courses, a required price on
  units, one enrollment per student per unit. Existing courses get their old price shared evenly
  across their units.
- 9 new tests (unit prices, buy one, buy all, discount rounding).
- Notes, defaults and client questions: `docs/requirements/unit-pricing.md`.

**Decisions (2026-12-10)**
- Unit prices **can differ** within a subject (confirmed).
- These 4 defaults are **in use for now and go to a client review**:
  1. The "buy all" discount applies to all the units a student doesn't have yet, in one payment
     (students who own some units get the discount on the rest).
  2. New units added later are free for students who bought "all units"; single-unit buyers pay for them.
  3. Access is lifetime.
  4. The teacher sets the discount; admins can change it.

## 2026-12-09 — New home page, O/L and A/L levels, streams

**Home page (built from the client's "Home page" PDF; craft.do used for style ideas only)**
- New landing page at `/`: menu, hero with search, "Free to watch" card, numbers, free classes,
  browse by stream, teachers, how it works, features, FAQ, final call to action, footer.
- Search shows matching courses as you type and opens the course.
- Buttons change with who is visiting: new visitors see **Sign in** and **Start free**; signed-in
  users see **Continue learning** (student), **Teaching panel** (teacher) or **Admin panel** (admin).
- Test colours for the client's review: 60% sky `#EAF4FB`, 30% ocean `#0B4A6F`, 10% coral `#FF6B5A`.
  Coral is kept for the main buttons only.
- Bold headings with a coral underline under "best teachers" (idea taken from a reference site).
- Animations: floating shapes, sections fade in on scroll, numbers count up, cards lift on hover,
  pulsing "Watch now" arrow. All switched off for people who turn on "reduce motion".
- First 5 of 15 3D images placed (books and cap, play bubble, notebook, laptop lesson,
  Physical Science). The image list and prompts are in `docs/requirements/home-page-images.md`.
- Files: `apps/web/src/features/home/`, `apps/web/public/home/`, `apps/web/src/app/(public)/page.tsx`.

**Backend**
- New public endpoint `GET /api/v1/public/home` with the numbers, published courses and teachers
  for the home page. No sign-in needed. It shares no emails, phone numbers or video IDs, and is
  cached for 60 seconds.
- Courses now have a **level** (O/L or A/L) and, for A/L only, a **stream**
  (Physical Science, Bio Science, Commerce, Arts, Technology).
- Students now have a level and stream too (saved when they sign up).
- Database migrations: `20261209100000_course_stream`, `20261209110000_levels`.
- The demo data gives each demo course a level and stream.

**Sign-up and course editor**
- Student sign-up asks "Which exam are you studying for?" (O/L or A/L). A/L students then choose
  their stream.
- Course editor: new Level field, plus a Stream field that only shows for A/L. "Grade / exam" is
  renamed "Exam year / batch".

**Released**
- Merged into `main` and pushed (merge `4a0b8f3`). The live API and website updated on their own and were
  checked: the new home page, the 5 images, live numbers and teachers, and the O/L / A/L question
  on sign-up all work. https://lms-beryl-theta.vercel.app

**Tracking**
- Requirement tracker for the home page: `docs/requirements/home-page.md` (done, partly done or
  missing, plus what we still need from the client).

## 2026-12-08 — Free test hosting

- Database moved to Neon (Postgres), the API to Render, the website to Vercel, and Redis to Upstash.
- The website talks to the API through its own address (`/api/v1`), so sign-in cookies work.
- Payment slips can be stored in the database (no file disk on the free hosting).
- Guide: `docs/deployment.md`.

## 2026-12-08 — Admin tools

- Admin course management, an activity trail of who did what, announcements, and a list of
  each teacher's students.

## 2026-12-03 to 2026-12-04 — Mobile app and design refresh

- Student mobile learning experience (Expo app).
- Device tracking and playback sessions improved.
- Gradient dashboard design across the web app.
- Upgraded to Node.js 24 LTS.

## 2026-12-02 — Web design system and safer slips

- New light web design system.
- Payment slip uploads hardened (file checks).
- CI fixed (ESLint 9, security scans, dependency updates).

## 2026-11-27 to 2026-11-30 — Foundations

- Monorepo set up (API, web, mobile, shared packages).
- Sign-up, sign-in and account management.
- Course authoring (units and lessons) and payment flows (bank slip).

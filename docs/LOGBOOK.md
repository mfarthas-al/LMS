# LMS logbook

A running record of what has been built. **Newest entries at the top.** One entry per piece of work:
what was done, in plain words, and where it lives. Add an entry every time something is built,
changed or deployed.

> Working name: **LMS**. The final product name is still being chosen. Once it is, we design a
> proper logo and replace "LMS" across the web app, the mobile app and the emails.

---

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

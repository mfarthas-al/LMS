# Home page (landing page) — requirements tracker

**Source of requirements:** client PDF "Home page (1).pdf" (4 pages).
**Style inspiration only:** https://www.craft.do/ (calm warm background, big serif headings, floating
pill menu, large rounded tinted panels). Content and section order come from the PDF; the look comes
from Craft.

**Route:** `/` → `apps/web/src/app/(public)/page.tsx` + `apps/web/src/features/home/HomePage.tsx`
**Data:** `GET /api/v1/public/home` (public, cached 60 s) → `apps/api/src/modules/public/`

_Last updated: 2026-12-09 (Phase 1 built)._

### Status key
| Mark | Meaning |
|------|---------|
| ✅ | Done |
| 🟡 | Partly done — see "What we need" |
| ⏳ | Phase 2 — needs a new feature first |
| ❌ | Not started |

---

## 1. Top announcement bar
> "NEW BATCH · Combined Maths 2028: Theory Batch opens in 34 days · See the timetable"

| Requirement | Status | Notes |
|---|---|---|
| Thin bar above the menu with a badge, a message and a link | ⏳ | Not shown yet |
| Message is editable by admins (not hard-coded) | ⏳ | |
| Counts down days to a date ("opens in 34 days") | ⏳ | |

**What we need:** decide the source — a "Pin to top bar" option on announcements, or the next
upcoming course (section 9).

## 2. Menu (navigation)
| Requirement | Status | Notes |
|---|---|---|
| Logo + "LMS" name | ✅ | Floating pill menu (Craft style), stays on top while scrolling |
| Links: Free classes · Streams · Teachers · FAQ (jump to sections) | ✅ | Hidden on phones to keep the bar clean |
| "Upcoming" link | ⏳ | Added once section 9 exists |
| Sign in + Get started buttons; "Go to dashboard" when signed in | ✅ | |
| Language switch සිං / த / EN | ⏳ | |
| Works on phones | ✅ | Logo + Sign in + Get started |

**What we need:** Sinhala and Tamil text for the whole site (translation is a separate job).

## 3. Hero
| Requirement | Status | Notes |
|---|---|---|
| Tag "O/L and A/L · Sinhala · Tamil · English" | ✅ | |
| Heading "Learn from Sri Lanka's best teachers." (highlight "best teachers") | ✅ | Serif heading, "best teachers" in blue italics |
| Sub-text from PDF | ✅ | |
| Search box: subject, grade or teacher | ✅ | Shows matching courses while typing; Search opens the course catalog (sign-in needed) |
| "Popular" quick tags | ✅ | Built from the most-enrolled subjects (e.g. "A/L Combined Mathematics") instead of fixed words |

## 4. "Free to watch" card
| Requirement | Status | Notes |
|---|---|---|
| Number of free classes (real count) | ✅ | Free = course price 0 |
| Teacher initials of free-class teachers | ✅ | Initials; photos once we have them |
| "Watch now" button → free classes | ✅ | |

## 5. "Live today" card
| Requirement | Status | Notes |
|---|---|---|
| Shows today's live class, time, subject and teacher | ⏳ | No live classes on the platform yet; card not shown |

**What we need:** a live-class feature (schedule + link, e.g. Zoom/YouTube Live).

## 6. Numbers strip
| Requirement | Status | Notes |
|---|---|---|
| Courses published | ✅ | Real count |
| Students enrolled | ✅ | Distinct students with active access |
| Teachers | ✅ | Teachers with at least one published course |
| Site visitors | ⏳ | Visits are not counted yet |

**What we need:** a visitor counter (simple daily counter, or an analytics service).

## 7. Free classes
| Requirement | Status | Notes |
|---|---|---|
| Heading "Start free. Pick any teacher." + "Showing N free classes…" | ✅ | |
| Filter: All levels / A/L / O/L | ✅ | Uses the new course **Level** field |
| Carousel with previous/next arrows | ✅ | Also swipes on phones |
| Card: level, FREE badge, subject (big), title, teacher, lessons · medium | ✅ | |
| Total minutes per class | ⏳ | Video length is not stored |

**What we need:** lesson duration (teacher types it in, or we read it from YouTube).

## 8. Browse by stream
| Requirement | Status | Notes |
|---|---|---|
| Tabs: A/L Physical Science, Bio Science, Commerce, Arts, Technology, O/L | ✅ | Only tabs that have courses are shown |
| Stream panel: course count + subjects + "Browse …" button | 🟡 | "Browse" opens the full catalog — the catalog has no stream filter yet |
| "Most purchased in this stream": top 3, teacher, students, price, View course | ✅ | Ranked by active enrollments |
| Courses have a level and (A/L only) a stream | ✅ | New **Level** and **A/L stream** fields in the course form (teachers and admins) |

Streams are **A/L only**: a course is O/L or A/L, and only A/L courses pick a stream
(Physical Science, Bio Science, Commerce, Arts, Technology).

**What we need:** client to confirm the stream list; teachers/admins to set Level and Stream on
existing courses (demo courses are already set).

## 9. Upcoming courses
| Requirement | Status | Notes |
|---|---|---|
| List of courses opening soon: date, stream, title, teacher, schedule, medium | ⏳ | |
| "Starts in N days" + early price | ⏳ | |
| "Remind me" → notify on the day registration opens | ⏳ | |

**What we need:** start date, schedule and early-price fields on courses, plus a notification system
(email or app push). Phase 2.

## 10. Teachers
| Requirement | Status | Notes |
|---|---|---|
| Heading "Teachers who know the syllabus" | ✅ | |
| Row per teacher: name, subjects, courses, students, arrow | ✅ | Subjects come from their courses; arrow searches the catalog for the teacher |
| Teacher photo | 🟡 | Initials for now |
| Public teacher profile page | ❌ | `/teachers/[id]` is still an empty page |

**What we need:** teacher photos and an optional one-line bio (from the client).

## 11. How it works
| Requirement | Status | Notes |
|---|---|---|
| 3 steps: Create your account · Choose a class · Learn anywhere | ✅ | Step 1 now mentions choosing O/L or A/L and the stream |

## 12. "Everything you need to learn, in one place"
| Requirement | Status | Notes |
|---|---|---|
| Protected video lessons (player preview) | ✅ | |
| Web and Android | ✅ | |
| Ask your teacher (chat preview) | ⏳ | Messaging does not exist yet — replaced by "News from your teachers" (announcements, which exist) |
| Calendar and reminders | ⏳ | Calendar page has no events yet — replaced by "Pay by bank slip" |
| Progress you can see | ⏳ | Lesson progress is not tracked yet — replaced by "Units and lessons" |

We only show features the platform really has; the three ⏳ cards come back when the features exist.

## 13. FAQ — "Before you enroll"
| Requirement | Status | Notes |
|---|---|---|
| Can I watch the free classes without paying? | ✅ | PDF answer |
| How do I pay for a course? | 🟡 | Drafted from how bank-slip payment works — client to confirm |
| Can I study on my phone? | 🟡 | Drafted — client to confirm |
| Which languages are available? | 🟡 | Drafted — client to confirm |
| What if my payment slip is rejected? | 🟡 | Drafted — client to confirm |
| Open/close (accordion) | ✅ | First question open by default |

## 14. Final call to action
| Requirement | Status | Notes |
|---|---|---|
| "Start with a free class today" + text | ✅ | Hidden when signed in |
| Buttons: Create a free account · See upcoming courses | 🟡 | Second button is "Browse courses" until section 9 exists |

## 15. Footer
| Requirement | Status | Notes |
|---|---|---|
| Logo + short description | ✅ | |
| Learn links: Free classes, Courses by stream, Teachers | ✅ | "Upcoming courses" link waits for section 9 |
| Account links: Sign in, Create account, Teach with us, Help and FAQ | ✅ | "Teach with us" opens sign-up |
| Contact: phone, email, YouTube channel | ❌ | Waiting for details |
| © year | ✅ | |
| Terms · Privacy · Refund policy | ❌ | Pages don't exist yet |
| Large "irfanict.edu.lk" wordmark | ✅ | |

**What we need:** phone number, email, YouTube link, and Terms / Privacy / Refund policy text.

## 16. Student sign-up (from "How it works" step 1)
| Requirement | Status | Notes |
|---|---|---|
| Student chooses O/L or A/L at sign-up | ✅ | Web sign-up; required for students |
| A/L students choose their stream | ✅ | Only shown and allowed for A/L |
| Saved on the student's account | ✅ | `User.level`, `User.stream` |
| Mobile app sign-up asks the same | ❌ | API accepts it; the mobile form needs the two fields (teammate) |
| Show the student's stream courses first (catalog / dashboard) | ❌ | Next step |
| Student can change level/stream later (profile) | ❌ | |

## General
| Requirement | Status | Notes |
|---|---|---|
| All numbers and lists come from real data (no fake numbers) | ✅ | |
| Sections with no data hide themselves | ✅ | Stats, free classes, streams, teachers |
| Fast first load even when the API is asleep (Render free) | ✅ | Page is pre-built and refreshed every 5 min; if the API is slow the browser loads the data |
| Works well on phones | ✅ | Checked at 375 px |
| No private data on the public endpoint | ✅ | No video IDs, emails or payment details (tested) |
| Sinhala / Tamil versions | ⏳ | |
| Attractive, animated feel | ✅ | Floating shapes, sections fade in on scroll, numbers count up, cards lift on hover, pulsing "Watch now" arrow |
| Animations respect "reduce motion" on phones | ✅ | Everything stays visible and still for those users |
| Colours: 60% sky #EAF4FB · 30% ocean #0B4A6F · 10% coral #FF6B5A | 🟡 | On the home page for the client's review; rest of the site still uses the old blue |
| 3D images (books, cap, laptop, stream objects) | 🟡 | 5 of 15 placed; the rest are listed in `home-page-images.md` |

---

## Everything we still need from the client
- [ ] Approve the colours and style (review in progress)
- [ ] Confirm the stream list (section 8)
- [ ] Teacher photos and optional one-line bios (section 10)
- [ ] Confirm the FAQ answers (section 13)
- [ ] Phone number, email, YouTube channel link (section 15)
- [ ] Terms, Privacy and Refund policy text (section 15)
- [ ] Decide: top bar from announcements or from upcoming courses (section 1)
- [ ] Phase 2 go-ahead: upcoming courses + reminders, live classes, visitor counter, lesson
      durations, messaging, calendar events, progress tracking, Sinhala/Tamil

## Things for us (not the client)
- [ ] Set Level / Stream on every real course (course form → Edit details)
- [ ] Mobile sign-up: add O/L–A/L and stream (teammate)
- [ ] Catalog: stream filter, and show the student's stream first
- [ ] Public teacher profile page

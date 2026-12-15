# Home page — 3D images to create

Use these prompts in an AI image tool (Adobe Firefly, ChatGPT, Gemini, Midjourney). Make every
image with the **same style line** so they look like one set. Send the files back and they get
placed on the home page.

## Style line (add to every prompt)
> 3D render, soft clay / matte plastic style, rounded friendly shapes, studio lighting, soft shadow,
> colour palette: deep ocean blue #0B4A6F, coral #FF6B5A, light sky blue #EAF4FB, white;
> plain light sky-blue background, centred object, no text, no logos, no people's faces.

## File rules
- PNG with **transparent background** if the tool allows (otherwise plain #EAF4FB background)
- At least **1600 × 1600 px**, square unless stated
- We convert them to small WebP files for phones, so size is not a problem

## Images

Files live in `apps/web/public/home/` (trimmed and resized to small WebP files, about 11–90 KB each).
The 5th image (calculator, atom, flask, compass) was made for Physical Science, so its row says that.


| # | Where on the page | Prompt (+ style line) | Status |
|---|---|---|---|
| 1 | **Hero** (main picture, right of the heading) | A stack of three school textbooks with an ocean-blue graduation cap on top, a coral pencil leaning on the books, a small smartphone beside them showing a play button | ✅ in the "Free to watch" card (`hero-books.webp`) |
| 2 | Hero, small floating object | A single coral play button shaped like a rounded speech bubble | ✅ floating beside the books (`play-bubble.webp`) |
| 3 | Hero, small floating object | A white open notebook with a coral bookmark ribbon | ✅ floating beside the books (`notebook.webp`) |
| 4 | Free classes (empty state / side art) | A laptop showing a video lesson with a big play button, a coffee mug and a pencil beside it | ✅ used in the "Protected video lessons" card (`laptop-lesson.webp`) |
| 5 | Stream: Physical Science | A calculator, a compass (geometry tool), a conical flask and a small atom model, grouped together | ✅ in the Physical Science stream panel (`stream-physical-science.webp`) |
| 6 | Stream: Bio Science | A DNA double helix next to a leaf and a small microscope | ✅ in the Bio Science stream panel (`stream-bio-science.webp`) |
| 7 | Stream: Commerce | A stack of coins, a small bar chart and a receipt | ✅ in the Commerce stream panel (`stream-commerce.webp`) |
| 8 | Stream: Arts | A paint palette, an open book and a quill pen | ✅ in the Arts stream panel (`stream-arts.webp`) |
| 9 | Stream: Technology | A circuit board chip, a gear and a small robot arm | ✅ in the Technology stream panel (`stream-technology.webp`) |
| 10 | Stream: O/L | A school backpack with a ruler and a pencil case | ✅ in the O/L stream panel (`stream-ol.webp`) |
| 11 | Feature: Web and Android | A laptop and an Android phone side by side, both showing the same play screen | ✅ on the "Web and Android" card (`feature-web-android.webp`) |
| 12 | Feature: Pay by bank slip | A paper bank slip with a coral check-mark badge on it | ✅ on the "Pay by bank slip" card (`feature-bank-slip.webp`) |
| 13 | Feature: Units and lessons | Stacked rounded cards like a staircase, each with a small play icon | ✅ on the "Units and lessons" card (`feature-units.webp`) |
| 14 | Feature: News from teachers | A coral megaphone with small speech bubbles coming out | ✅ on the "News from your teachers" card (`feature-news.webp`) |
| 15 | Final call to action | A graduation cap flying upward with a few coral and white confetti shapes | ✅ floating above the buttons in the final section (`cta-graduation.webp`) |

## Students (round 2)

These three show people, so the style line changes slightly: **use this one instead** of the
style line above.

> 3D render, soft clay / matte plastic Pixar-like style, friendly cartoon character, rounded
> shapes, studio lighting, soft shadow, colour palette: deep ocean blue #0B4A6F, coral #FF6B5A,
> light sky blue #EAF4FB, white; transparent background, no text, no logos, no brand names on
> devices.

Make the students look **Sri Lankan**: warm brown skin, black hair, dark eyes. Uniforms are
**all white**, as in Sri Lankan government schools. **No neckties** on the boys, and no blazers.
If a tool keeps giving light skin or brown hair, add "South Asian Sri Lankan teenager" at the
start of the prompt.

| # | Where on the page | Prompt (+ student style line) | Status |
|---|---|---|---|
| 16 | Hero, or the "Web and Android" card | A Sri Lankan schoolgirl of about 16 with black hair in two plaits tied with white ribbons, wearing a white school uniform frock, sitting cross-legged on a floor cushion at home, smiling while watching a lesson on a smartphone held in both hands, an open textbook and a coral pencil case beside her | ❌ |
| 17 | "How it works" section (the three steps) | A Sri Lankan schoolboy of about 17 with short black hair, wearing a plain white short-sleeved school shirt, sitting at a simple wooden desk, watching a video lesson on an ocean-blue laptop with a coral play button on screen, writing notes in an exercise book, a small stack of books beside him | ❌ |
| 18 | Final call to action, or the sign-up page panel | Three Sri Lankan students (two girls with black plaits and white ribbons, one boy with short black hair), all in white school uniforms, cheering together; one girl holds up a results sheet with a big coral "A" grade on it, a few coral and white confetti pieces around them | ❌ |

Tips:
- Make 3–4 versions of each and pick the best; hands and fingers often come out wrong.
- Square, at least 1254 × 1254 px, transparent background (like the last 10).

## Better than 3D (from the client)
- [ ] Real photos of each teacher (head and shoulders, plain background, smiling)
- [ ] 2–3 photos of students studying (with their permission)

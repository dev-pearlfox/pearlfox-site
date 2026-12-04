# PearlFox Website — Permanent Rules

## Environment notes (Manvi's setup)

- **Screenshots always live at `~/Documents/Screenshots/`.** When Manvi says "check the latest screenshot," look there first (sorted by mtime), not on the Desktop.

## Favicon / GitHub Pages Octocat cache (SEO gotcha, fixed 2026-09-17)

Symptom seen: Google SERP showed the GitHub octocat instead of the PearlFox fox next to `pearlfox.io`.

Root cause: before a real `/favicon.ico` was deployed, requests to `pearlfox.io/favicon.ico` fell through to GitHub Pages' default 404 HTML page, which embeds a base64 octocat. Google's favicon indexer misfiled that octocat as the site's favicon and cached it. This can happen to any GitHub-Pages-hosted site that goes live without a favicon in place from day one.

What was done:
- Removed the 816 KB PNG-in-SVG `favicon.svg` (RealFaviconGenerator output — not a real vector, was a Google fetch-timeout risk) and the `<link rel="icon" type="image/svg+xml">` tags pointing at it.
- Added `robots.txt` (allows all, points at sitemap) and `sitemap.xml` (originally 5 public pages: index, company, products, security, faq; `products.html` has since been deleted and `team.html` added, so the sitemap now lists index, company, team, security, faq).
- Cache-busted the favicon `<link>` tags across all pages that existed then with `?v=2` to force Google's favicon indexer to re-fetch.
- Left `/favicon.ico` reachable at the canonical path (browsers auto-request it regardless of `<link>` tags).

Rules going forward:
- If the favicon design ever changes, **bump the query-string version** on all `<link rel="icon">` / `<link rel="apple-touch-icon">` tags in **every** HTML file that has them (public pages plus the noindex preview folders `learn4u/`, `timesheet/`, `peakon/`, `incidents/`; find them all with `grep -rl 'rel="icon"' --include=*.html .` rather than trusting a hand-kept list, and note preview pages use `../` paths) (`?v=3`, then `?v=4`, etc.) — not doing this leaves users and Google seeing the old cached icon for months.
- Never let `/favicon.ico` 404 on GitHub Pages, even temporarily, or the octocat-cache trap re-arms itself.
- Any newly-created HTML page in this site must copy the full favicon block from `index.html` — do not omit it "because browsers auto-request `/favicon.ico`"; Google's favicon indexer explicitly looks at the `<link>` tags.



## Heart-Logic Caution Signal (applies to every Heart section in this document)

Whenever a request, question, or planned change touches, modifies, or risks disturbing **any** Heart-level logic documented anywhere in this file — not just the section it happens to be discussed under — prefix the response with a red heart (❤️) before proceeding, asking for confirmation, or explaining the risk. This makes Heart-adjacent moments immediately visible in the conversation, on top of (not instead of) the normal "stop and ask" behavior each Heart section already requires.

## The Heart — Nav Bar & Section 1/2/3 Structure (NEVER touch without explicit confirmation)

The home page (`index.html`) opens with three tightly-coupled pieces — the sticky nav, the hero (section 1), the Company section (section 2), and the Products section (section 3) — whose heights, positions, and the scroll-driven logo handoff between them were tuned through many rounds of real bug fixes on 2026-09-13/14. Getting any one of them wrong breaks the others in ways that are easy to ship without noticing.

**Heart components — stop and ask before touching any of these:**
- `nav` and `nav.nav-solid` (`shared.css`) — transparent-over-hero at the top, solid once scrolled (`scroll > 40px`, via `shared.js`)
- `.nav-logo-target` / `.nav-logo-target-icon` / `.nav-logo-target-word` — the invisible landing spot the flying logo docks into; must stay `opacity:0` (never `visibility:hidden` — hidden elements are excluded from click hit-testing, which broke the nav home-link once already)
- `.brand-mark-icon` / `.brand-mark-word` (`shared.css`) — the actual flying elements; must keep `pointer-events:none` (without it, the visible image itself steals the click instead of passing it through to `.nav-logo-target`, which shipped as a real bug) and `z-index:9999` with **no z-indexed ancestor between them and `<body>`** (an ancestor with its own z-index traps their z-index inside it — this is exactly how the logo ended up rendering behind the nav despite having z-index:9999)
- `makeFlyer()` / `updateLogoHandoff()` (`shared.js`) — the FLIP-based scroll handoff. The `flightStart` freeze-on-entry pattern is load-bearing: blending toward the element's *live* (continuously scrolling) position instead of a frozen start point is what let the logo swing off-screen when section 2's height changed
- `getNavH()` (`shared.js`) — nav height is *measured live*, never hardcoded. Nav wraps to multiple rows on mobile (taller than the 64px desktop height), and a hardcoded value silently desyncs the flight timing there
- `.brand-mark{min-height:1000px}` (section 2) and `section.app-preview{padding:88px 0}` + its `640px`-min-height visual column (section 3) — the two heights the scroll-handoff math is tuned against
- `.brand-mark > .wrap` must **never** get its own explicit `z-index`** — the earlier bug where the flying logo rendered behind the nav was caused by exactly this (an ancestor z-index capping the flying elements' z-index:9999 to its own lower value); `position:relative` alone is safe, a `z-index` on top of it is not
- The explicit `width`/`height` **HTML attributes** on `.hero-photo`, `.brand-mark-icon`, `.brand-mark-word`, and `.ap-panel-shot` — every one of these renders at a CSS size derived from `height:auto` or `width:auto`, which the browser can only resolve once it knows the image's real aspect ratio. Without the attributes, that aspect ratio isn't known until the image file has actually finished downloading — fine on a local `file://` load (instant/cached), but on a real network this measured late, silently different, and broke the flight (this shipped live on 2026-09-14: the wordmark's height read as 0 before its image loaded, and the hero photo — the largest file on the page — collapsing then "popping" to its real height shoved section 2's whole position down after the icon had already been measured, sending it to a stale target). The attributes fix this at the source, since the browser then knows the correct aspect ratio immediately, before any byte of the image has arrived.

**Rules for the heart:**
- Changing section 2 or section 3's height requires re-verifying the scroll handoff still starts/lands correctly (the trigger is keyed off `.brand-mark`'s own bottom edge reaching the nav — see `updateLogoHandoff()`).
- Never add `overflow:hidden` to `.brand-mark` (or any ancestor of the flying elements) — it clips the logo mid-flight the instant it moves outside that box's bounds, exactly as it visually needs to. (Decorative backgrounds like the circuit-line pattern don't need it — they're already sized to their own box via `inset:0`.)
- Never give `.brand-mark-icon`/`.brand-mark-word` (or the target elements) a lower z-index, and never give an ancestor of theirs its own z-index — either one silently re-traps them behind the nav.
- If a new element needs to sit visually "in" the nav-logo area, it must go into `.nav-logo-target` (the real, always-clickable link) — never a second copy layered on top, which is what caused the original click-through bug.
- Any new `<img>` added inside `.brand-mark`, the hero, or anywhere its rendered size affects the scroll-handoff math (directly or by shifting layout above/around it) must carry real `width`/`height` attributes matching its actual pixel dimensions — not just CSS sizing. This is exactly what let local and live behave differently once already; it will again if skipped.
- `#company` and `#products` must **never** get `scroll-snap-align` again — even `proximity` mode can tug the scroll position while the user scrolls through that exact zone, fighting the scroll-position-driven flight and making it feel stuck/stuttery. Only `header.hero.hero-scenic` (section 1, safely before the flight begins) may carry it. If scroll-snap ever needs revisiting for section 2/3, flight smoothness wins the tradeoff unless explicitly told otherwise.
- If unsure whether a change touches this system: **STOP and ask.**

## Home page glide to section 2 (owner requirement, 2026-12-04)

Requirement from the owner: once a visitor lands on `pearlfox.io` and scrolls down from the top (a little or a lot), section 2 (`#company`) comes on screen. And from section 2, scrolling up goes back to section 1 (the top).

How it is built: `home-glide.js` (loaded by `index.html` only, after `shared.js`). When the page is above section 2 and the visitor scrolls down by wheel, touch swipe or keys (ArrowDown, PageDown, Space), the page smooth-scrolls to the top of section 2 (just under the nav, measured live). It happens every time the visitor is above section 2. Scrolling UP glides back to the top of section 1, but ONLY while the logo flight has not started (the bottom of section 2 is still below the screen). Once the logo is flying, or in Products and below, scrolling up is normal. Normal scrolling everywhere else. Nav links and hash links are not touched. Users with `prefers-reduced-motion` get normal scrolling.

Rules:
- It lives in its OWN file so `shared.js` (the logo handoff Heart) is never edited for this. Do not move it into `shared.js`.
- It must NEVER be turned into `scroll-snap` on `#company` or `#products` (see the scroll-snap rule above). It uses a one-off script glide instead.
- Why it is safe for the flight: the flight starts only when the BOTTOM of section 2 rises into view; the glide stops at the TOP of section 2, so the flight is still at its start. (Extended on 2026-12-04, see the next section: it now also glides on to section 3, and the old "up-glide does not fire while the logo is flying" rule is REPLACED.)
- Tested 2026-12-04 with Playwright, 17 checks (wheel 40 and 1500 px down and up, PageDown/PageUp/ArrowUp, phone swipe both ways, up-glide NOT firing while the logo is flying or from Products, reduced motion, nav link to Products, flight still docks). If `.brand-mark` height or the nav changes, re-run that kind of test.

## Home page glide, section 2 to section 3 and back (owner requirement, 2026-12-04)

Owner: "the logo flying stays the same, but section 2 to section 3 (and back) works the same concept, with snap scroll, that's all." Confirmed with the owner before touching anything (this is Heart-adjacent).

There are now THREE resting stops, all in `home-glide.js` only (`stops()` = hero 0, top of `#company`, top of `#products`, each measured live just under the nav):
- DOWN: glide to the next stop below. Hero -> section 2 -> section 3. From the top of section 3 downward, scrolling is normal.
- UP: from the top of section 3 or anywhere above it, glide to the next stop above (section 3 -> section 2 -> hero), including while the logo is mid-flight. Deeper inside section 3 and below, scrolling up is normal.
- The logo flight is untouched: it is driven by scroll position, so the glide just scrolls and the logo flies by itself. At the top of section 3 (just under the nav) the logo is exactly docked (verified: flying icon and `.nav-logo-target-icon` overlap at 0px).
- Touch fix: once a swipe starts a glide, the rest of that swipe is cancelled (`gestureTaken`), otherwise the finger scrolls natively on top of the glide and overshoots.
- Still NO `scroll-snap`, still no edits to `shared.js`. Reduced motion = normal scrolling.
- Testing gotcha: `html{scroll-behavior:smooth}` makes `scrollTo()` smooth, so tests must use `scrollTo({top, behavior:'instant'})` to jump, and must not leave old headless browsers running (CPU contention gives false failures).
- Tested 2026-12-04 with Playwright: 48 checks on desktop 1440x900, laptop 1280x720 and tablet 820x1100 (wheel, PageDown/PageUp/ArrowUp, rapid flicks do not skip a section, mid-flight both ways, logo docked at section 3 and undocked at section 2, no sideways scroll) plus 5 phone-swipe checks at 390x844.

## Hover zoom (owner requirement, 2026-12-04)

- **Section 2 capsules:** each of the six zooms to 110% on hover (`.bm-cap:hover{scale:1.1}` in `shared.css`). It uses the separate CSS `scale` property with its own fast `.2s` transition, so the slow staggered slide-in (`transform`/`opacity`) is untouched. Do NOT switch it to `transform:scale`: the slide-in rules own `transform` and would override it. Mouse devices only (`@media (hover:hover)`); reduced motion = no zoom.
- **Header text links, bubble / elastic effect (owner asked, 2026-12-04, dock-style magnify):** the hovered link zooms to 1.1, the links right next to it (both sides) to 1.05, and the next ones to 1.02, so a wave of size runs along the menu. Springy: `transition:scale .5s cubic-bezier(.3,2.5,.5,1)` makes the hovered link pop to about 1.145 and settle at 1.1 (neighbours about 1.07 then 1.05); on mouse-out it dips slightly under 1 and settles (that is the elastic feel). A plain easeOutBack(1.56) peaked at only 1.110, too small to see, so do not weaken the curve. The previous-sibling cases use `:has(+ a:hover)`; without `:has()` the hovered link and the links after it still react. Edge links react on one side only. Links (Home, Products, Company, Services, Team, Security, FAQ, Contact): desktop mouse only (`min-width:721px` and `hover:hover`; on phones they are rows in the drawer). Applies on every page, because the nav CSS is shared. Only `.navlinks a` is touched. The logo and the nav container are NOT part of this and must not be (Heart). A zoom on the logo was asked about and is still undecided: the flying logo is `pointer-events:none` on purpose, so it cannot be hovered without changing a Heart rule. Ask first.
- Tested 2026-12-04 with Playwright: all six capsules and all eight links zoom x1.100 and return to normal (1440px, 1000px/780px, inner page), the logo target does not move, no sideways scroll, the logo still docks at section 3.

## Hero tagline arrival (owner requirement, 2026-12-04)

On landing, "Work. Focus. Relax." arrives word by word: each word (and the dots between) fades in from slightly below with a short blur-to-sharp, in order, about 2 seconds in total, once per page load. CSS only (`@keyframes taglineArrive` + `.hero-tagline h2>span` in `shared.css`, delays 0.2/0.5/0.7/1.0/1.2s). Rules: animate the SPANS only, with `opacity`/`translate`/`filter`. NEVER animate `transform` on `.hero-tagline` (that is its position) or on `.tagline-dot` (that centres the dots), or the layout jumps. Reduced motion = words simply visible. Tested 2026-12-04: hidden at the start, staggered, all visible at the end, final positions identical to the no-animation layout (desktop and 390px phone), logo glide and docking unaffected.

## Header text arrives after the hero words (owner requirement, 2026-12-04)

On landing, the header text links (Home ... Contact) stay hidden until "Work. Focus. Relax." has finished, then ALL EIGHT slide down from the top of the screen TOGETHER, in perfect sync, no stagger (owner asked, 2026-12-04; was one-by-one at first): 48px above their spot, fading in, 0.7s, starting at 2.1s (`@keyframes navLinkArrive`, `.nav-logo-target ~ .navlinks a`, in `shared.css`). The 2.1s is the tagline's end (last delay 1.2s + 0.9s): **if the tagline timing changes, change this base too.** HOME PAGE ONLY (inner pages have no `.nav-logo-target`, so their menu shows at once), desktop only (721px+; phones use the drawer), reduced motion = no animation. The logo stays visible from the start (only the text links wait). Rules: animate only the `a` elements' `opacity`/`translate`, never `.navlinks`' own `transform` (it centres the row); no `to` keyframe and `backwards` fill, so after the animation the links return to their normal 0.9 opacity and the hover zoom still works. Tested 2026-12-04 (Relax done about 2.0s, links visible from about 2.4s all at once, positions and opacity identical across all eight on every frame, start above their final spot; layout identical to no-animation; inner page not delayed; glide and logo docking unaffected). Caveat: someone who lands already scrolled (a `#products` link) sees the menu appear about 2s late.

## Flying-logo hover zoom (owner requirement, 2026-12-04, Heart-adjacent, owner approved the approach)

Hovering the flying PearlFox logo (icon + wordmark together) zooms it to 1.1 with the same springy ease as the header words, both in section 2 and once docked in the nav (the real `.nav-logo-target` stays `opacity:0`, so the flying logo IS the visible nav logo). Built WITHOUT touching the Heart: `home-logo-hover.js` (own file, loaded by `index.html` after `home-capsules.js`) + three `[data-pf-zoom]` rules in `shared.css` after the capsule hover rules. `shared.js` and the existing `.brand-mark-icon`/`.brand-mark-word` rules are unchanged.

Why it is built this way (do not "simplify" it):
- `.brand-mark-icon`/`.brand-mark-word` must stay `pointer-events:none` (click-through to the nav home link), so `:hover` can never fire on them. The script does its own hit test (pointer vs the logo's on-screen box) and sets `data-pf-zoom` = `on` / `off` / `snap`.
- The zoom uses the separate CSS `scale` property, never `transform` (shared.js writes `transform`). BUT `scale` is applied BEFORE `transform`, so it also scales any `translate()` inside it: during the flight (`translate(dx,dy) scale(s)`) a zoom would drag the logo sideways by 10% of its travel. So the script only allows the zoom when the computed transform has no translation (`none` at rest, or the pure `scale()` when docked) and forces `snap` (scale 1, no transition) the moment the flight starts. It also re-checks on every scroll event.
- Mouse devices only (`hover:hover` + `pointer:fine`); reduced motion = off; phones/touch = script does nothing.
- If the dock mechanism in `shared.js` ever changes (e.g. the docked transform gains a translate), this zoom MUST be re-checked: the safety test is "computed transform has |tx|,|ty| < 0.5".
- Tested 2026-12-04 (Playwright, 21 checks): x1.100 at rest and docked, centre unchanged (0.00px), wordmark zooms with the icon, click-through intact while zoomed (`elementFromPoint` = `.nav-logo-target`), `pointer-events` still `none`, mid-flight scale exactly 1 with identical position with/without the pointer, still docks exactly (0px), glide works, reduced motion / phone inactive.

## Section 2 paragraph under the flying logo (owner requirement, 2026-12-04)

The `<p class="lead">` under the logo in `#company` (`index.html`) was rewritten in simple words: "PearlFox makes simple, useful software. Our first app, Eagle View, keeps your mail, meetings and day in one place." (it was: "PearlFox builds focused, well-crafted software — starting with Eagle View, a desktop companion that keeps mail, meetings, and your day in one glance."). Keep it plain, short and two lines or fewer. The section is a fixed height, so the shorter text shifts nothing, and the glide and docking were re-tested after the change. The hidden `og:description` / `twitter:description` meta tags still use the old wording; update them too if the owner wants the share previews to match.

## Header link shadow (owner requirement, 2026-12-04)

`.navlinks a` has a four-layer dark `text-shadow` (tight edge, mid, soft, wide halo) so the white words stay readable on the bright orange hero sky. The old two-layer shadow looked washed out there. On the dark sections the shadow is invisible, which is fine. One rule in `shared.css`, shared by every page. Do not lighten it. The shadow scales with the hover zoom, so no extra work is needed there.

## Section 2 capsules: what PearlFox builds (owner requirement, 2026-12-04)

Six capsules in section 2: three on the left, three on the right, sliding in from the screen edges when section 2 is reached (every time; they slide out again when the visitor returns to the hero). Labels (owner's list): Software Development, Desktop Apps, Mobile Apps (NOT built yet, only planned; the owner asked on 2026-12-04 to remove the "Coming soon" tag, so the capsules say what PearlFox can build, not what it ships; aria-label is "What PearlFox can build"), Web App Development, Custom Features, Annual Care & Support. Do not add a label that PearlFox cannot back up; a planned thing is the owner's call to show; the tag was removed for Mobile Apps by his request.

How: markup `.bm-caps` inside `#company` (index.html), CSS `.bm-caps*`/`.bm-cap*` in shared.css (before the hero block), trigger in `home-capsules.js` (IntersectionObserver, top band of the screen). They are `position:absolute`, so section 2's height and the logo flight are untouched; z-index 1, far below the flying logo (9999).
- Capsule widths (owner, 2026-12-04), side layout only (above 900px wide), done in `home-capsules.js` `sizeCapsules` (measures, sets `min-width`; reruns on resize and when fonts load). The LEFT column is the reference: left 2nd ("Desktop Apps") = average of left 1st and left 3rd. Each RIGHT capsule is as wide as the left capsule in the same row (right grows toward the left, right edges stay aligned). Row 1 and row 2 match exactly. Row 3 CANNOT: "Annual Care & Support" needs about 310px for its text, "Mobile Apps" is about 216px; min-width only widens, so the right third keeps its text width (never cut or wrapped). Phones are not touched.
- Wide screens (over 1100px): side columns, centred then raised 50px (owner asked, 2026-12-04; `translateY(calc(-50% - 50px))`). Phones (bottom layout) are NOT raised: they would cover the button. BIG on purpose (owner asked, 2026-12-04): font-size clamp(12px, 2.5vw - 16.5px, 21px) so it grows with the free space beside the logo text (about 20px at 1440, 21px max); padding, gap, dot and tag are in em so everything scales together. Do not use a fixed size: bigger fixed sizes overlapped the text at 1280 and below.
- 901-1100px: same side columns, fixed 12.5px.
- 900px and below: two compact columns at the bottom, one line per capsule.
- Hidden (not overlapping) when too short: under 500px high; wide screens under 700px high; narrow screens under 725px high. On a real phone the section is only as tall as the browser window WITHOUT the address bar (100svh), so many iPhones in Safari (about 660px) fall in the hidden band.
- **TEMPORARY ORANGE (owner asked, 2026-12-04, "change the colour to orange to check"):** the capsule background in `shared.css` (`.bm-cap`) is currently `linear-gradient(180deg,#FFB066 0%,#FF9A3D 50%,#F57C00 100%)`, text unchanged. It is a colour check, not a final decision. To go back to pearl, restore the gradient in the next bullet. Ask the owner before committing either colour.
- Colour (owner asked, 2026-12-04; was the shipped colour until the orange check above): PEARL, the colour of the "Pearl" in the PearlFox name: vertical (top to bottom) gradient sampled from the wordmark image's "Pearl" letters: #F8F5F2 0%, #F4E0C6 15%, #EACFB1 50%, #DFB891 78%, #C7986B 100%; text #1a0e04 bold. Shadow copies the 3D look of the "Pearl" in the wordmark image (owner asked): bright inset top edge, warm inset shade along the bottom, soft dark drop shadow underneath (no light glow). The dot is dark on the pearl. (It was orange for a short time, same as .btn-primary; the owner changed it to pearl.)
- No JS = capsules simply visible. Reduced motion = no slide.
Tested 2026-12-04 with Playwright (7 screen sizes, overlap, on-screen, no sideways scroll, section height unchanged, replay, logo still docks).

Added 2026-09-14 after fixing, in order: the flying logo swinging off-screen when section 2's height changed, the logo rendering fully behind the nav (ancestor z-index trap), a frosted-glass blur bleeding onto the docked logo (nav's `backdrop-filter`), the docked logo being unclickable (`visibility:hidden` excludes an element from hit-testing, and the visible image itself was stealing clicks meant for the underlying link), the flight landing in the wrong place live but not locally (missing image `width`/`height` attributes — see above), and the flight feeling stuck/stuttery (scroll-snap on `#company`/`#products` fighting the scroll-driven animation). All six are now fixed and documented above so they don't quietly come back.

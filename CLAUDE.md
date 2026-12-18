# CLAUDE.md — Cymbiotika case-study clone

## Goal
Pixel-close clone of https://doemedia.com/cymbiotika/ (DOE Media case study), built
section by section. Learning / practice project. The deployed copy (Vercel, from GitHub `manish-m27/animation`) must
keep the "practice clone, not affiliated" banner (`.disclaimer`), the neutral `<title>` and `noindex` —
never present it as the real site.

## Stack rules
- Plain **HTML + CSS + vanilla JS** only. No frameworks, no build step, no npm.
- Open `index.html` directly in a browser (or `python3 -m http.server`) to run.
- One stylesheet: `css/style.css`. One script: `js/main.js` (plus `js/pouch-data.js`, which is
  data only: the pouch photo as a data URI, so the particle engine can read its pixels when the
  page is opened via `file://` — browsers block pixel reads of local image files).
- Fonts via Google Fonts `<link>` in `index.html`.

## Structure
```
index.html          page markup, one <section> per site section
css/style.css       design tokens (:root vars) first, then one block per section
js/main.js          small init functions, one per feature, called on DOMContentLoaded
js/pouch-data.js    pouch photo as a data URI (needed for WebGL/canvas pixel reads on file://)
assets/images/      images downloaded from the reference site
CLAUDE.md           these rules
TASKS.md            plan + progress checklist
```

## Code conventions
- Design tokens (colors, fonts, spacing) live in `:root` CSS variables — never hard-code a
  color twice.
- Class naming: BEM-ish (`hero__title`, `hero__stat--big`).
- Section ids must match the original anchors: `#top`, `#brand`, `#challenge`,
  `#solution`, `#results`, `#team`, `#next`.
- Mobile-first CSS; breakpoints copied from the original: `480px`, `900px`, `1100px`.
- Animations: CSS transitions/keyframes first; JS toggles classes and counts numbers.
  Exception (to match the original's JS-driven motion): the loader timeline, trailing cursor,
  scroll-driven marquee, WebGL particles and the smooth scroller are animated from `js/main.js`.
  They all run on one shared `ticker` (rAF); the scroller updates first each frame.
  Always respect `prefers-reduced-motion`.
- Smooth scrolling is the in-house Lenis-style `scroller` in `js/main.js` — no library, and no CSS
  `scroll-behavior: smooth` (it would fight the scroller). Read scroll speed from `scroller.velocity`;
  use `scroller.to(y)` for programmatic scrolls. Elements that need their own native wheel
  scrolling get `data-lenis-prevent`.
- Keep copy (text) identical to the original site.
- Accessibility: real `<a>`/`<button>`, alt text on images, skip link, `aria-hidden` on
  duplicated marquee content.

## Workflow
1. Work one section at a time, in the order listed in TASKS.md.
2. Before building a section, check its reference (screenshot from the user, if given).
3. After finishing, tick it off in TASKS.md and note any guessed values.
4. Don't start the next section until the user approves the current one.

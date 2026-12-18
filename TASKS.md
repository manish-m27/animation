# TASKS.md — plan & progress

Legend: [x] done · [~] done but needs visual check against original · [ ] todo

## Phase 0 — Setup
- [x] Project structure (index.html, css/, js/, assets/)
- [x] CLAUDE.md rules + TASKS.md plan
- [x] Download hero images → `assets/images/hero/` (10 aspect-ratio crops)

## Phase 1 — Header + Hero + marquee (rebuilt from the real reference, 2026-12-18)
- [x] Nav: logo, 01–06 section links (hidden ≤1100px), "Work with DOE ↗" pill; white over photo,
      ink + white fade once scrolled; active-section highlight
- [x] Full-bleed hero photo, 10 crops picked by screen aspect ratio (`assets/images/hero/`), blue overlay
- [x] "( Case study )" / "Cymbiotika × DOE Media" row (desktop only) with drawing hairline
- [x] Glass badges with lime dots
- [x] H1 "Where others / failed, DOE / delivered." (+ sr-only "Cymbiotika case study:"), line-mask reveal
- [x] Lede + "See the results ↓" button, 3 stats with count-up
- [x] Green marquee with lime asterisks — scroll-driven like the original: drifts left 60px/s,
      flips right while scrolling up, speeds up with scroll velocity (60 + 6·|v| px/s)
- [x] Loader: caption row + progress line, "DOE × / Cymbiotika" slide-up, 0→100 counter,
      7 photo cards fly in (+ hero crop last), cards fall away, hero card grows into the hero
      (`assets/images/stack/s1–s7.webp`). `?static` or reduced motion skips it, like the original.
- [x] Cursor: 10px ink dot trailing the pointer; 54px sage circle over links; mouse devices only
- [~] Awaiting user approval

### Values taken from the original (computed styles at 1440×900 and 390×844)
- Element positions match the original within ~2px at both sizes.
- Colors/spacing/sizes copied from the original stylesheet.

### Known differences
- Display font: original uses Neue Haas Display (commercial, not copied). Stand-in: Inter Tight 600,
  letter-spacing tuned so headline line widths match (±10px).
- Loader cards: original is WebGL with a shader "bend"; clone uses DOM cards + a 3D tilt.
- Original's 3D pouch / pill effects (and the cursor's orange "pouch" state) not cloned.
- Original uses Lenis smooth scrolling; clone uses native scroll (marquee velocity is smoothed to match).

## Phase 2 — ( 01 ) The brand  (#brand)  — done 2026-12-18
- [x] Section head (( 01 ) / The brand / Cymbiotika, San Diego) with hairline
- [x] Statement with scroll word-fill (16% → 100% per word, top@82% → bottom@42%)
- [x] Lead, body, 3 facts — fade-up at 90% of the viewport
- [x] Particle engine (raw WebGL port of the original three.js scene, `canvas#gl`):
      liposome sphere (16k beads, cut-away octant) in `#slotLipo`, swirl-in intro,
      morphs to Vitamin C pouch beads at `#slotPouch`, 3D puffed pouch mesh fades in;
      cursor parts the beads; hovering/tapping the pouch bursts it (cursor → orange "pouch" state)
- [x] Fix (2026-12-18): sphere + pouch were missing when index.html is opened via file:// —
      browsers block canvas/WebGL pixel reads of local image files. Pouch photo now embedded as a
      data URI (`js/pouch-data.js`); liposome no longer waits on the pouch image.
- [x] Sphere match pass (2026-12-18): glassy membrane shell with green fresnel rim (r 1.98);
      quality tiers copied from the original (GPU/cores/memory → high 16k / mid 62% / low 38% beads,
      lower DPR, smaller max bead; `?tier=high|mid|low` overrides; adaptive resolution on slow frames);
      beads part around the trailing cursor position (lerp .18, same as the cursor dot).
      Verified side by side with the original at ?tier=high and ?tier=low (idle + hover).
- [x] Pouch hover burst size (2026-12-18): added the original's burst shrink — while bursting, the
      whole bead group scales by 1 + (min(1, pouchW·1.15/3.7) − 1)·smooth(burst) ≈ 0.5, so the bubble
      cloud is about the pouch's width (≈375px at 1440×900) instead of ≈650px. Hit box ignores it.
      Verified side by side with the original.
- [~] Awaiting user approval
- Next in the original: ( 01.1 ) The product — blue photo block ("The product is genuinely better.")

### Notes
- Pouch shading tuned to the original's colours (within ~4%) with Khronos Neutral tone mapping.
- Inter now loaded with optical sizing (opsz 14–32) like the original, so body text wraps identically.

## Smooth scrolling (added 2026-12-18)
- [x] Lenis-style scroller, no library: wheel eased (lerp 0.1, multiplier 0.9), trackpads/touch/keyboard
      native, anchor links 1.8s ease-out + focus target, locked during the loader,
      off for `?static` / reduced motion. Marquee reads `scroller.velocity`; particles run after
      the scroller on the shared ticker.
- Tested with real wheel input: 1 notch → 90px eased over ~0.8s; trackpad deltas pass straight
  through; "01 Brand" link glides 0 → 981px in 1.8s; wheel during loader ignored.

## Phase 3 — ( 02 ) Challenge  (#challenge)
- [ ] Not started

## Phase 4 — ( 03 ) Solution  (#solution)
- [ ] Not started

## Phase 5 — ( 04 ) Results  (#results)
- [ ] Not started

## Phase 6 — ( 05 ) Founders  (#team)
- [ ] Not started

## Phase 7 — ( 06 ) Next  (#next) + footer
- [ ] Not started

## Phase 8 — Polish
- [ ] Responsive pass (360 / 768 / 1440)
- [ ] Reduced-motion + keyboard check
- [ ] Image optimisation

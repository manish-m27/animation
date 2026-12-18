// Cymbiotika case-study clone — loader, cursor, nav, hero, marquee
// Timings / sizes / speeds are taken from the original site's app.js.
(() => {
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isStatic = /[?&]static\b/.test(location.search) || reduceMotion; // ?static skips the loader, like the original
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const isMobile = () => matchMedia("(max-width: 900px)").matches;

  const $ = (s, el = document) => el.querySelector(s);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const rand = Math.random;
  const lerp = (a, b, t) => a + (b - a) * t;

  // GSAP eases used by the original, as CSS cubic-beziers
  const EASE = {
    expoOut: "cubic-bezier(0.16, 1, 0.3, 1)",
    expoInOut: "cubic-bezier(0.87, 0, 0.13, 1)",
    power3In: "cubic-bezier(0.32, 0, 0.67, 0)",
  };
  const power2Out = (t) => 1 - (1 - t) * (1 - t);
  const power3Out = (t) => 1 - Math.pow(1 - t, 3);

  /* ------------------------------------------------------------------
     Smooth scroller (Lenis-style, no library)
     - mouse wheel: target += delta × 0.9, page eases toward it (lerp 0.1 per 60fps frame)
     - trackpads, touch, keyboard, scrollbar: left native, scroller just follows
     - anchor links: 1.8s ease-out (1 − (1 − t)⁴)
     - .velocity = px per 60fps frame of the smoothed scroll (marquee reads it)
     - off with ?static / reduced motion (native scroll, instant anchor jumps), like the original
     ------------------------------------------------------------------ */
  history.scrollRestoration = "manual";

  const scroller = (() => {
    const enabled = !isStatic;
    const WHEEL_MULT = 0.9, LERP = 0.1;
    const limit = () => Math.max(0, document.documentElement.scrollHeight - innerHeight);
    const clampY = (y) => Math.min(limit(), Math.max(0, y));
    const s = {
      current: scrollY, target: scrollY, velocity: 0,
      lerping: false, anim: null, stopped: false, written: null,
    };

    const write = (y) => {
      s.written = y;
      window.scrollTo(0, y);
    };
    const settle = () => {                          // hand control back to native scroll
      s.lerping = false; s.anim = null;
      s.current = s.target = scrollY;
    };

    // trackpad vs mouse wheel, same test as the original: a "wheel-like" event has whole-line
    // deltas or a big vertical-only step; once a gesture shows a trackpad-like event it stays native
    let lastWheel = 0, trackpad = false;
    addEventListener("wheel", (e) => {
      if (e.ctrlKey) return;                         // pinch-zoom
      if (s.stopped) { e.preventDefault(); return; }
      if (!enabled || e.target.closest?.("[data-lenis-prevent]")) return;
      const now = performance.now();
      const wheelLike = e.deltaMode === 1 || (e.deltaX === 0 && Math.abs(e.deltaY) >= 50);
      if (now - lastWheel > 150) trackpad = !wheelLike;
      else if (!wheelLike) trackpad = true;
      lastWheel = now;
      if (trackpad) { if (s.lerping || s.anim) settle(); return; }

      e.preventDefault();
      let d = e.deltaY;
      if (e.deltaMode === 1) d *= 16;
      else if (e.deltaMode === 2) d *= innerHeight;
      if (!s.lerping && !s.anim) s.current = s.target = scrollY;
      s.anim = null;
      s.target = clampY(s.target + d * WHEEL_MULT);
      s.lerping = true;
    }, { passive: false });

    // anything that moved the page that wasn't us (keyboard, scrollbar drag, find-in-page) wins
    addEventListener("scroll", () => {
      if (s.written !== null && Math.abs(scrollY - s.written) <= 1.5) return;
      if (s.lerping || s.anim) settle();
    }, { passive: true });
    addEventListener("resize", () => { s.target = clampY(s.target); });

    return {
      get velocity() { return s.velocity; },
      stop() { s.stopped = true; settle(); },
      start() { s.stopped = false; settle(); },
      // smooth scroll to y over `duration` seconds (anchor links)
      to(y, duration = 1.8) {
        y = clampY(y);
        if (!enabled || s.stopped) { window.scrollTo(0, y); settle(); return; }
        if (!s.lerping && !s.anim) s.current = scrollY;
        s.lerping = false;
        s.target = y;
        s.anim = { from: s.current, to: y, t0: performance.now(), dur: duration * 1000 };
      },
      update(now, dt) {
        const before = s.current;
        if (s.anim) {
          const a = s.anim, t = Math.min(1, (now - a.t0) / a.dur);
          s.current = a.from + (a.to - a.from) * (1 - Math.pow(1 - t, 4));
          write(s.current);
          if (t >= 1) s.anim = null;
        } else if (s.lerping) {
          s.current = lerp(s.current, s.target, 1 - Math.pow(1 - LERP, dt * 60));
          if (Math.abs(s.target - s.current) < 0.5) { s.current = s.target; s.lerping = false; }
          write(s.current);
        } else {
          s.current = scrollY;                       // native scrolling: just follow
        }
        s.velocity = dt > 0 ? (s.current - before) / (dt * 60) : 0;
      },
    };
  })();

  // one rAF for everything: scroller moves first, then whatever reads scroll position
  const ticker = (() => {
    const fns = [];
    let prev = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0, (now - prev) / 1000));
      prev = now;
      scroller.update(now, dt);
      for (const f of fns) f(now, dt);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    return { add: (f) => fns.push(f) };
  })();

  // in-page links glide there (1.8s ease-out) and move focus to the target, as the original
  function initAnchors() {
    document.querySelectorAll('a[href^="#"]').forEach((a) =>
      a.addEventListener("click", (e) => {
        const id = a.getAttribute("href").slice(1);
        if (!id) return;
        const el = id === "top" ? 0 : document.getElementById(id);
        if (el === null) return;
        e.preventDefault();
        scroller.to(el === 0 ? 0 : el.getBoundingClientRect().top + scrollY);
        if (el !== 0) {
          el.setAttribute("tabindex", "-1");
          el.focus({ preventScroll: true });
        }
      })
    );
  }

  /* ------------------------------------------------------------------
     Hero reveal + stat count-up
     ------------------------------------------------------------------ */
  function heroIn() {
    const hero = $(".hero");
    if (hero.classList.contains("is-in")) return;
    hero.classList.add("is-in");
    if (reduceMotion) return;

    document.querySelectorAll(".hero__stats dd").forEach((el, i) => {
      const [, pre, num, post] = el.textContent.match(/^(\D*)(\d+)(.*)$/) || [];
      if (!num) return;
      const target = Number(num);
      const start = performance.now() + 750 + i * 120;
      el.textContent = pre + "0" + post;
      const tick = (now) => {
        const t = Math.min(Math.max((now - start) / 1600, 0), 1);
        el.textContent = pre + Math.round(target * power3Out(t)) + post;
        if (t < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  let particles = null;
  function ready() {
    document.body.classList.add("is-ready");
    setTimeout(heroIn, isStatic ? 60 : 760);
    if (particles) particles.start();
  }

  /* ------------------------------------------------------------------
     Loader: counter + bar, photo cards fly in, last card becomes the hero
     ------------------------------------------------------------------ */
  function cardSize() {
    const f = isMobile()
      ? Math.min(innerWidth * 0.62 * 1.25, innerHeight * 0.46)
      : Math.min(innerHeight * 0.54, 560);
    return { w: f * 0.8, h: f };
  }

  // card state = { cx, cy (offset from screen centre, px), rot (rad), w, h }
  const cardTransform = (s) =>
    `translate(-50%, -50%) translate(${s.cx}px, ${s.cy}px) rotate(${s.rot}rad)`;

  function makeCard(src) {
    const card = document.createElement("div");
    card.className = "stack__card";
    const bend = document.createElement("div");   // tilts + clips the photo
    bend.className = "stack__bend";
    const img = new Image();
    img.src = src;
    img.alt = "";
    bend.appendChild(img);
    card.appendChild(bend);
    $("#stack").appendChild(card);
    return { el: card, bend, img, s: null };
  }

  function flyIn(card, isHero) {
    const { w, h } = cardSize();
    const from = {
      w: w * 1.22, h: h * 1.22,
      cx: (rand() - 0.5) * 160,
      cy: innerHeight * 0.5 + h * 0.95,
      rot: (rand() - 0.5) * 0.9,
    };
    const to = {
      w, h,
      cx: isHero ? 0 : (rand() - 0.5) * 52,
      cy: (isMobile() ? innerHeight * 0.1 : 0) + (isHero ? -4 : (rand() - 0.5) * 30),
      rot: isHero ? -0.035 : (rand() - 0.5) * 0.24,
    };
    card.s = to;
    card.el.animate(
      [
        { width: from.w + "px", height: from.h + "px", transform: cardTransform(from) },
        { width: to.w + "px", height: to.h + "px", transform: cardTransform(to) },
      ],
      { duration: 1200, easing: EASE.expoOut, fill: "forwards" }
    );
    // the original bends the card in a shader with an elastic ease; a 3D tilt approximates it
    card.bend.animate(
      [
        { transform: "perspective(900px) rotateX(-38deg)" },
        { transform: "perspective(900px) rotateX(7deg)", offset: 0.35 },
        { transform: "perspective(900px) rotateX(-3deg)", offset: 0.6 },
        { transform: "perspective(900px) rotateX(0deg)" },
      ],
      { duration: 1500, easing: "ease-out" }
    );
  }

  function fallAway(card, delay) {
    const s = card.s;
    const end = {
      ...s,
      cy: innerHeight * 0.5 + s.h * 1.3 + rand() * 140,
      cx: s.cx + (rand() - 0.5) * 320,
      rot: s.rot + (rand() - 0.5) * 1.1,
    };
    card.el.animate(
      [{ transform: cardTransform(s) }, { transform: cardTransform(end) }],
      { duration: 1050, delay, easing: EASE.power3In, fill: "forwards" }
    ).finished.then(() => card.el.remove());
  }

  // the hero card zooms into the photo's focus point, then grows to cover the hero
  function heroCardImage(card, focus, zoom) {
    const pos = `${focus[0] * 100}% ${(1 - focus[1]) * 100}%`;
    Object.assign(card.img.style, { objectPosition: pos, transformOrigin: pos, transform: `scale(${zoom})` });
  }

  function growIntoHero(card, zoom) {
    const media = $("#heroMedia");
    const r = media.getBoundingClientRect();
    const end = {
      w: r.width, h: r.height, rot: 0,
      cx: r.left + r.width / 2 - innerWidth / 2,
      cy: r.top + r.height / 2 - innerHeight / 2,
    };
    const s = card.s;
    const opts = { duration: 1600, easing: EASE.expoInOut, fill: "forwards" };
    card.el.getAnimations().forEach((a) => a.commitStyles?.() || a.cancel());
    card.el.animate(
      [
        { width: s.w + "px", height: s.h + "px", transform: cardTransform(s) },
        { width: end.w + "px", height: end.h + "px", transform: cardTransform(end) },
      ],
      opts
    );
    card.bend.animate([{ borderRadius: "14px" }, { borderRadius: "0px" }], opts);
    const heroPos = getComputedStyle($("img", media)).objectPosition;
    return card.img.animate(
      [
        { transform: `scale(${zoom})`, objectPosition: card.img.style.objectPosition },
        { transform: "scale(1)", objectPosition: heroPos },
      ],
      opts
    ).finished;
  }

  async function initLoader() {
    const loader = $("#loader");
    const num = $("#loaderNum");
    const bar = $("#loaderBar");
    const html = document.documentElement;

    if (isStatic) {
      loader.style.display = "none";
      ready();
      return;
    }

    html.classList.add("is-loading");
    scroller.stop();                                   // no scrolling while the loader runs
    scrollTo(0, 0);
    requestAnimationFrame(() => loader.classList.add("is-on"));

    // counter: tween to the new value in .5s (power2.out); bar follows via CSS
    let shown = 0;
    const progress = (v) => {
      const from = shown, t0 = performance.now();
      shown = v;
      bar.style.transform = `scaleX(${v / 100})`;
      const tick = (now) => {
        const t = Math.min((now - t0) / 500, 1);
        num.textContent = Math.round(lerp(from, v, power2Out(t)));
        if (t < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };

    // the hero card uses the same crop the hero will show for this screen shape
    const heroSource =
      [...document.querySelectorAll("#heroMedia source")].find((s) => matchMedia(s.media).matches) ||
      $("#heroMedia img");
    const focus = (heroSource.dataset.focus || ".5,0").split(",").map(Number);
    const zoom = Number(heroSource.dataset.zoom) || 1;
    const srcs = $("#stack").dataset.cards.split(" ")
      .concat(heroSource.getAttribute("srcset") || heroSource.getAttribute("src"));

    const loads = srcs.map((src) => {
      const img = new Image();
      img.src = src;
      return img.decode().then(() => src, () => src);
    });

    await sleep(450);
    const cards = [];
    let last = 0;
    for (let i = 0; i < srcs.length; i++) {
      const src = await loads[i];
      const wait = last + 280 - performance.now();   // one card every 280ms at most
      if (wait > 0) await sleep(wait);
      last = performance.now();

      const isHero = i === srcs.length - 1;
      const card = makeCard(src);
      if (isHero) heroCardImage(card, focus, zoom);
      flyIn(card, isHero);
      cards.push(card);
      progress(Math.round(((i + 1) / srcs.length) * 70));
    }
    html.classList.add("gl-img");

    await document.fonts.ready;
    progress(82);
    await sleep(600);           // the original compiles its 3D scene here
    progress(100);

    await sleep(700);
    loader.classList.add("is-done");
    const hero = cards.pop();
    cards.forEach((c, i) => fallAway(c, (cards.length - i) * 45));
    growIntoHero(hero, zoom).then(() => {
      html.classList.remove("gl-img", "is-loading");
      scroller.start();
      requestAnimationFrame(() => hero.el.remove());
    });
    setTimeout(ready, 520);
    setTimeout(() => (loader.style.display = "none"), 1900);
  }

  /* ------------------------------------------------------------------
     Nav: white over the photo, ink once scrolled; current section link
     ------------------------------------------------------------------ */
  function initNav() {
    const nav = $(".nav");
    const links = [...nav.querySelectorAll(".nav__links a")];
    const sections = links.map((a) => $(a.getAttribute("href")));

    const update = () => {
      nav.classList.toggle("is-top", scrollY < 40);
      const mid = innerHeight * 0.5;
      links.forEach((a, i) => {
        const r = sections[i] && sections[i].getBoundingClientRect();
        const on = !!r && r.top <= mid && r.bottom > mid;
        a.classList.toggle("is-cur", on);
        on ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current");
      });
    };
    addEventListener("scroll", update, { passive: true });
    addEventListener("resize", update);
    update();
  }

  /* ------------------------------------------------------------------
     Hero badges: one line if it fits the column, else wrap (desktop)
     ------------------------------------------------------------------ */
  function initBadges() {
    const badges = $(".hero__badges");
    const fit = () => {
      badges.classList.remove("is-wrap");
      if (isMobile()) return;
      const wl = parseFloat(getComputedStyle($(".hero")).getPropertyValue("--wl")) || 0.42;
      const g = parseFloat(getComputedStyle($(".hero__copy")).paddingLeft) || 0;
      const width = Math.ceil(badges.getBoundingClientRect().width);
      badges.classList.toggle("is-wrap", width > wl * innerWidth + 70 - g);
    };
    fit();
    document.fonts.ready.then(fit);
    addEventListener("resize", fit);
  }

  /* ------------------------------------------------------------------
     Scroll effects: statement word-fill, fade-up on enter
     ------------------------------------------------------------------ */
  function initScrollFx() {
    // split [data-fill] text into word spans (.wd)
    const fill = $("[data-fill]");
    const words = [];
    if (fill) {
      const split = (node) =>
        [...node.childNodes].forEach((n) => {
          if (n.nodeType === 3) {
            const frag = document.createDocumentFragment();
            n.textContent.split(/(\s+)/).forEach((part) => {
              if (!part) return;
              if (/^\s+$/.test(part)) return frag.append(part);
              const w = document.createElement("span");
              w.className = "wd";
              w.textContent = part;
              frag.append(w);
              words.push(w);
            });
            n.replaceWith(frag);
          } else if (n.nodeType === 1) split(n);
        });
      split(fill);
    }
    const rise = [...document.querySelectorAll("[data-rise]")];

    const update = () => {
      const H = innerHeight;
      // fill runs from "top of statement at 82% of screen" to "bottom at 42%"
      if (fill && !reduceMotion) {
        const r = fill.getBoundingClientRect();
        const p = Math.min(1, Math.max(0, (0.82 * H - r.top) / (0.4 * H + r.height)));
        const t = p * (words.length + 2);
        words.forEach((w, i) => {
          const o = (0.16 + 0.84 * Math.min(1, Math.max(0, t - i))).toFixed(3);
          if (w.__o !== o) { w.__o = o; w.style.opacity = o; }
        });
      }
      for (let i = rise.length - 1; i >= 0; i--) {
        if (rise[i].getBoundingClientRect().top < H * 0.9) {
          rise[i].classList.add("is-in");
          rise.splice(i, 1);
        }
      }
    };
    addEventListener("scroll", update, { passive: true });
    addEventListener("resize", update);
    update();
  }

  /* ------------------------------------------------------------------
     Particles (WebGL): one bead cloud that travels between "slots".
     Brand section: liposome sphere (#slotLipo) → Vitamin C pouch (#slotPouch).
     Port of the original's three.js scene to raw WebGL.
     ------------------------------------------------------------------ */
  function initParticles() {
    const canvas = $("#gl");

    // Quality tier, detected exactly like the original (GPU name, cores, memory; ?tier= overrides).
    // On a "low"/"mid" machine the original draws fewer beads at a lower resolution, so the clone
    // must do the same or the sphere looks denser than the reference on that machine.
    const tierName = (() => {
      const q = (location.search.match(/[?&]tier=(high|mid|low)\b/) || [])[1];
      if (q) return q;
      let gpu = "";
      try {
        const c = document.createElement("canvas").getContext("webgl");
        const info = c && c.getExtension("WEBGL_debug_renderer_info");
        gpu = info ? String(c.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
        const lose = c && c.getExtension("WEBGL_lose_context");
        if (lose) lose.loseContext();
      } catch {}
      if (/apple/i.test(gpu) || /iPhone|iPad|Macintosh/.test(navigator.userAgent)) return "high";
      if (/swiftshader|llvmpipe|software|microsoft basic/i.test(gpu) ||
          /Mali-(4|T\d|G[35]\d)\b|Adreno \(TM\) [2-5]\d\d|PowerVR|Intel\(R\) HD Graphics( [2-5]\d\d)?\b/i.test(gpu)) return "low";
      const cores = navigator.hardwareConcurrency || 8, mem = navigator.deviceMemory || 8;
      return cores <= 2 || mem <= 2 ? "low" : cores <= 4 || mem <= 4 ? "mid" : "high";
    })();
    const TIER = {
      high: { beads: 1, dpr: 1, aa: true, px: 72 },
      mid: { beads: 0.62, dpr: 0.78, aa: false, px: 52 },
      low: { beads: 0.38, dpr: 0.58, aa: false, px: 36 },
    }[tierName];
    document.documentElement.dataset.tier = tierName;

    const gl = canvas.getContext("webgl", { antialias: TIER.aa, alpha: true, premultipliedAlpha: true });
    if (!gl) { canvas.remove(); return null; }

    // ---------- small math kit (column-major 4×4) ----------
    const clamp01 = (v) => Math.min(1, Math.max(0, v));
    const range = (v, a, b) => clamp01((v - a) / (b - a));
    const smooth = (f) => f * f * (3 - 2 * f);
    const inOut3 = (f) => (f < 0.5 ? 4 * f * f * f : 1 - Math.pow(-2 * f + 2, 3) / 2);
    const mul = (a, b) => {
      const o = new Float32Array(16);
      for (let c = 0; c < 4; c++)
        for (let r = 0; r < 4; r++)
          o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
      return o;
    };
    const invert = (m) => {
      const [a00, a01, a02, a03, a10, a11, a12, a13, a20, a21, a22, a23, a30, a31, a32, a33] = m;
      const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10,
        b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12,
        b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30,
        b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
      const d = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
      return new Float32Array([
        (a11 * b11 - a12 * b10 + a13 * b09) * d, (a02 * b10 - a01 * b11 - a03 * b09) * d,
        (a31 * b05 - a32 * b04 + a33 * b03) * d, (a22 * b04 - a21 * b05 - a23 * b03) * d,
        (a12 * b08 - a10 * b11 - a13 * b07) * d, (a00 * b11 - a02 * b08 + a03 * b07) * d,
        (a32 * b02 - a30 * b05 - a33 * b01) * d, (a20 * b05 - a22 * b02 + a23 * b01) * d,
        (a10 * b10 - a11 * b08 + a13 * b06) * d, (a01 * b08 - a00 * b10 - a03 * b06) * d,
        (a30 * b04 - a31 * b02 + a33 * b00) * d, (a21 * b02 - a20 * b04 - a23 * b00) * d,
        (a11 * b07 - a10 * b09 - a12 * b06) * d, (a00 * b09 - a01 * b07 + a02 * b06) * d,
        (a31 * b01 - a30 * b03 - a32 * b00) * d, (a20 * b03 - a21 * b01 + a22 * b00) * d,
      ]);
    };
    const perspective = (fovy, aspect, near, far) => {
      const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
      return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
    };
    // three.js Euler 'XYZ' rotation, uniformly scaled
    const rotScale = (x, y, z, s) => {
      const a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), e = Math.cos(z), f = Math.sin(z);
      const ae = a * e, af = a * f, be = b * e, bf = b * f;
      return new Float32Array([
        c * e * s, (af + be * d) * s, (bf - ae * d) * s, 0,
        -c * f * s, (ae - bf * d) * s, (be + af * d) * s, 0,
        d * s, -b * c * s, a * c * s, 0,
        0, 0, 0, 1,
      ]);
    };
    // hex → linear rgb (three.js ColorManagement does the same)
    const toLin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
    const hex = (h) => [1, 3, 5].map((i) => toLin(parseInt(h.slice(i, i + 2), 16) / 255));
    const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const randDir = () => {
      const u = rand() * 2 - 1, th = rand() * Math.PI * 2, r = Math.sqrt(1 - u * u);
      return [r * Math.cos(th), u, r * Math.sin(th)];
    };

    // ---------- scene constants (same as the original) ----------
    const CAM_Z = 20, FOV = (30 * Math.PI) / 180;
    const D0 = 2 * Math.tan(FOV / 2) * CAM_Z;           // world units visible vertically at z=0
    const V = Math.round((isMobile() ? 9000 : 16000) * TIER.beads);   // bead count
    const PAL = { orange: hex("#E8832E"), amber: hex("#C9772F"), light: hex("#F6C27A") };

    // ---------- shapes: { P: positions, C: colours, S: sizes, box, rx, ry, sway } ----------
    const fibSphere = (n) => {
      const out = [], g = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < n; i++) {
        const y = 1 - ((i + 0.5) / n) * 2, r = Math.sqrt(1 - y * y), s = g * i;
        out.push([Math.cos(s) * r, y, Math.sin(s) * r]);
      }
      return out;
    };
    const cutaway = (p) => p[0] > -0.02 && p[1] > -0.02 && p[2] > -0.02; // one octant removed

    // shape 0 — liposome: 4 bilayer shells with an octant cut away, filled with an orange core
    function liposome(R = 1.85) {
      const P = new Float32Array(V * 3), C = new Float32Array(V * 3), S = new Float32Array(V);
      const layers = [
        [0.3, R, 1, hex("#3E7A5C"), hex("#6E9E7E")],
        [0.17, R - 0.12, 0.55, hex("#DDAE62"), hex("#C48D42")],
        [0.17, R - 0.22, 0.55, hex("#DDAE62"), hex("#C48D42")],
        [0.22, R - 0.34, 0.95, hex("#5E9072"), hex("#93B89A")],
      ];
      let k = 0;
      layers.forEach(([share, rad, size, c1, c2]) => {
        const n = Math.round(V * share);
        const pts = fibSphere(Math.round(n / 0.875) + 8).filter((p) => !cutaway(p));
        for (let i = 0; i < n && k < V; i++, k++) {
          const p = pts[i % pts.length];
          P.set([p[0] * rad, p[1] * rad, p[2] * rad], k * 3);
          C.set(mix3(c1, c2, rand()), k * 3);
          S[k] = size * (0.9 + rand() * 0.2);
        }
      });
      for (; k < V; k++) {
        const d = randDir(), r = Math.cbrt(rand()) * (R - 0.52);
        P.set([d[0] * r, d[1] * r, d[2] * r], k * 3);
        C.set(rand() < 0.75 ? mix3(PAL.orange, PAL.amber, rand()) : PAL.light, k * 3);
        S[k] = 1.2 + rand() * 0.5;
      }
      return { P, C, S, box: [4.2, 4.2], rx: -0.26, ry: -0.42, sway: 1 };
    }

    // shape 8 — the liposome's beads scattered wide (intro: they swirl in)
    function scatter(from) {
      const P = new Float32Array(V * 3);
      for (let i = 0; i < V; i++) {
        const d = randDir(), r = 4.5 + rand() * 6;
        P.set([d[0] * r * 1.5, d[1] * r * 0.9, d[2] * r * 0.15], i * 3);
      }
      return { P, C: from.C, S: from.S, box: [4.2, 4.2], rx: -0.26, ry: -0.42, sway: 1 };
    }

    // shape 1 — pouch: beads sampled from the pouch photo's opaque pixels, coloured by the photo
    let pouchW = 2;
    function pouchShape(img) {
      const w = 180, h = Math.round((w * img.height) / img.width);
      const cv = document.createElement("canvas");
      cv.width = w; cv.height = h;
      const cx = cv.getContext("2d", { willReadFrequently: true });
      cx.drawImage(img, 0, 0, w, h);
      const px = cx.getImageData(0, 0, w, h).data, solid = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (px[i + 3] > 150) solid.push([x, y, i]); }
      const H = 3.6, W = (H * w) / h;
      pouchW = W;
      const P = new Float32Array(V * 3), C = new Float32Array(V * 3);
      for (let k = 0; k < V; k++) {
        const [x, y, i] = solid[(rand() * solid.length) | 0];
        const u = (x + rand()) / w, v = (y + rand()) / h;
        const bulge = Math.sin(Math.PI * clamp01(u)) * Math.sin(Math.PI * clamp01(v)) * 0.22;
        P.set([(u - 0.5) * W, (0.5 - v) * H, (rand() < 0.5 ? 1 : -1) * bulge * (0.6 + rand() * 0.4)], k * 3);
        C.set([toLin(px[i] / 255), toLin(px[i + 1] / 255), toLin(px[i + 2] / 255)], k * 3);
      }
      return { P, C, S: null, box: [W * 1.15, H * 1.08], rx: 0, ry: 0 };
    }

    // the 3D pouch: a pillow-shaped mesh inflated from the photo's alpha (distance transform)
    function pouchMesh(img, H = 3.6) {
      const gw = 120, gh = Math.round((gw * img.height) / img.width);
      const cv = document.createElement("canvas");
      cv.width = gw; cv.height = gh;
      const cx = cv.getContext("2d", { willReadFrequently: true });
      cx.drawImage(img, 0, 0, gw, gh);
      const px = cx.getImageData(0, 0, gw, gh).data, n = gw * gh;
      const inside = new Uint8Array(n), depth = new Float32Array(n);
      for (let i = 0; i < n; i++) inside[i] = px[i * 4 + 3] > 127 ? 1 : 0;
      let m = inside.slice();
      for (let it = 1; it < 60; it++) {           // erode one ring per pass → distance to edge
        const next = new Uint8Array(n); let any = false;
        for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
          const k = y * gw + x;
          if (m[k] && (y === 0 || m[k - gw]) && (y === gh - 1 || m[k + gw]) && (x === 0 || m[k - 1]) && (x === gw - 1 || m[k + 1])) {
            next[k] = 1; depth[k] = it; any = true;
          }
        }
        m = next;
        if (!any) break;
      }
      const W = (H * img.width) / img.height, puff = H / 2.6;
      const pos = new Float32Array(n * 6), uv = new Float32Array(n * 4);
      for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
        const k = y * gw + x, u = (x + 0.5) / gw, v = (y + 0.5) / gh;
        let d = clamp01((depth[k] - 2) / 15);
        d = 1 - Math.pow(1 - d, 2.4);
        const z = inside[k] ? 0.13 * puff * d * (1 - 0.2 * Math.pow((v - 0.5) * 2, 2)) : 0;
        const X = (u - 0.5) * W, Y = (1 - v) * H - H / 2;
        pos.set([X, Y, z], k * 3);                 // front skin
        pos.set([X, Y, -z * 0.92], (n + k) * 3);   // back skin
        uv.set([u, 1 - v], k * 2);
        uv.set([u, 1 - v], (n + k) * 2);
      }
      const front = [], back = [];
      for (let y = 0; y < gh - 1; y++) for (let x = 0; x < gw - 1; x++) {
        const a = y * gw + x, b = a + 1, c = a + gw, d = c + 1;
        if (inside[a] || inside[b] || inside[d] || inside[c]) {
          front.push(a, c, d, a, d, b);
          back.push(n + a, n + d, n + c, n + a, n + b, n + d);
        }
      }
      // vertex normals
      const idx = new Uint32Array(front.concat(back)), nrm = new Float32Array(pos.length);
      for (let i = 0; i < idx.length; i += 3) {
        const [i0, i1, i2] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3];
        const ux = pos[i1] - pos[i0], uy = pos[i1 + 1] - pos[i0 + 1], uz = pos[i1 + 2] - pos[i0 + 2];
        const vx = pos[i2] - pos[i0], vy = pos[i2 + 1] - pos[i0 + 1], vz = pos[i2 + 2] - pos[i0 + 2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        for (const j of [i0, i1, i2]) { nrm[j] += nx; nrm[j + 1] += ny; nrm[j + 2] += nz; }
      }
      for (let i = 0; i < nrm.length; i += 3) {
        const l = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) || 1;
        nrm[i] /= l; nrm[i + 1] /= l; nrm[i + 2] /= l;
      }
      return { pos, nrm, uv, idx, frontCount: front.length, backCount: back.length };
    }

    // ---------- GL programs ----------
    const compile = (vs, fs) => {
      const p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const loc = {};
      const nA = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES), nU = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < nA; i++) { const a = gl.getActiveAttrib(p, i).name; loc[a] = gl.getAttribLocation(p, a); }
      for (let i = 0; i < nU; i++) { const u = gl.getActiveUniform(p, i).name; loc[u] = gl.getUniformLocation(p, u); }
      return { p, loc };
    };
    const SRGB = `vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1.0/2.4)) - 0.055, step(0.0031308, c)); }`;

    const beads = compile(`
      attribute vec3 aFrom, aTo, aCFrom, aCTo; attribute vec4 aRnd; attribute float aSFrom, aSTo;
      uniform mat4 uMV, uProj;
      uniform float uMix, uTime, uScale, uSwirl, uSize, uShrink, uVis, uGS, uMR, uMaxPx;
      uniform vec3 uMouse;
      varying vec3 vCol;
      void main(){
        float m = clamp((uMix - aRnd.x * 0.32) / 0.68, 0.0, 1.0); m = m * m * (3.0 - 2.0 * m);
        vec3 p = mix(aFrom, aTo, m);
        float tr = sin(m * 3.14159);                                    // beads swirl while morphing
        vec3 wob = vec3(sin(aRnd.w * 6.2831 + uTime * 0.6), cos(aRnd.w * 4.13 + uTime * 0.5), sin(aRnd.w * 3.37 - uTime * 0.55));
        p += wob * (0.02 + tr * uSwirl * (0.5 + aRnd.y));
        vec2 dm = p.xy - uMouse.xy; float dd = length(dm);              // the cursor parts the beads
        float push = smoothstep(uMR, 0.0, dd) * (1.0 - tr);
        p.xy += dm / (dd + 1e-4) * push * uMR * 0.55; p.z += push * uMR * 0.35;
        vCol = mix(aCFrom, aCTo, m);
        vec4 mv = uMV * vec4(p, 1.0);
        gl_PointSize = clamp(uSize * uGS * mix(aSFrom, aSTo, m) * (0.6 + aRnd.y * 0.8) * (1.0 - uShrink * 0.97) * uVis * uScale / -mv.z, 0.0, uMaxPx);
        gl_Position = uProj * mv;
        if (gl_PointSize < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`, `
      precision mediump float;
      varying vec3 vCol;
      ${SRGB}
      void main(){
        vec2 q = gl_PointCoord * 2.0 - 1.0; float r2 = dot(q, q); if (r2 > 1.0) discard;
        vec3 n = vec3(q.x, -q.y, sqrt(1.0 - r2));                       // each bead is a tiny lit sphere
        vec3 L = normalize(vec3(-0.35, 0.6, 0.72));
        float dif = max(dot(n, L), 0.0);
        float spec = pow(max(dot(reflect(-L, n), vec3(0.0, 0.0, 1.0)), 0.0), 34.0);
        float rim = pow(1.0 - n.z, 2.2);
        vec3 c = vCol * (0.5 + 0.64 * dif) + spec * 0.5 + rim * vCol * 0.18;
        float a = smoothstep(1.0, 0.8, r2);
        gl_FragColor = vec4(toSRGB(c) * a, a);
      }`);

    const skin = compile(`
      attribute vec3 aPos, aNrm; attribute vec2 aUv;
      uniform mat4 uMV, uProj, uNM;
      varying vec3 vN, vV; varying vec2 vUv;
      void main(){
        vec4 mv = uMV * vec4(aPos, 1.0);
        vN = normalize((uNM * vec4(aNrm, 0.0)).xyz); vV = normalize(-mv.xyz); vUv = aUv;
        gl_Position = uProj * mv;
      }`, `
      precision mediump float;
      #define LIGHT_AMB 1.55
      #define LIGHT_DIF 0.55
      uniform sampler2D uTex; uniform float uOpacity, uBack; uniform vec3 uBackCol;
      varying vec3 vN, vV; varying vec2 vUv;
      ${SRGB}
      vec3 toLin(vec3 c){ return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
      vec3 neutral(vec3 c){
        float x = min(c.r, min(c.g, c.b));
        float off = x < 0.08 ? x - 6.25 * x * x : 0.04;
        c -= off;
        float peak = max(c.r, max(c.g, c.b));
        if (peak < 0.76) return c;
        float d = 0.24, np = 1.0 - d * d / (peak + d - 0.76);
        c *= np / peak;
        float g = 1.0 - 1.0 / (0.15 * (peak - np) + 1.0);
        return mix(c, vec3(np), g);
      }
      void main(){
        vec4 t = texture2D(uTex, vUv);
        if (t.a < 0.02) discard;
        vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
        vec3 L = normalize(vec3(-4.0, 5.0, 7.0));
        float dif = max(dot(n, L), 0.0);
        vec3 H = normalize(L + normalize(vV));
        float spec = pow(max(dot(n, H), 0.0), 60.0) * 0.35;            // clear-coat sheen
        float fres = pow(1.0 - max(dot(n, normalize(vV)), 0.0), 3.0) * 0.12;
        vec3 base = uBack > 0.5 ? uBackCol : toLin(t.rgb);
        vec3 c = base * (LIGHT_AMB + LIGHT_DIF * dif) + spec + fres + 0.045;  // + soft white env reflection
        c = neutral(c);                                                  // Khronos PBR Neutral, as the original
        float a = t.a * uOpacity;
        gl_FragColor = vec4(toSRGB(c) * a, a);
      }`);

    const membrane = compile(`
      attribute vec3 aPos;
      uniform mat4 uMV, uProj, uNM;
      varying vec3 vN, vV;
      void main(){
        vec4 mv = uMV * vec4(aPos, 1.0);
        vN = normalize((uNM * vec4(aPos, 0.0)).xyz); vV = normalize(-mv.xyz);
        gl_Position = uProj * mv;
      }`, `
      precision mediump float;
      uniform float uO;
      varying vec3 vN, vV;
      ${SRGB}
      void main(){
        float f = clamp(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0);
        float a = (pow(f, 5.0) * 0.55 + f * f * 0.05) * uO;
        gl_FragColor = vec4(toSRGB(vec3(0.18, 0.42, 0.32)) * a, a);
      }`);

    // ---------- buffers ----------
    const buf = (data, target = gl.ARRAY_BUFFER, usage = gl.STATIC_DRAW) => {
      const b = gl.createBuffer();
      gl.bindBuffer(target, b);
      gl.bufferData(target, data, usage);
      return b;
    };
    const rnd = new Float32Array(V * 4);
    for (let i = 0; i < V * 4; i++) rnd[i] = rand();
    const ones = new Float32Array(V).fill(1);
    const B = {
      rnd: buf(rnd),
      from: buf(new Float32Array(V * 3), gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW), to: buf(new Float32Array(V * 3), gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW),
      cFrom: buf(new Float32Array(V * 3), gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW), cTo: buf(new Float32Array(V * 3), gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW),
      sFrom: buf(ones, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW), sTo: buf(ones, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW),
    };
    let shapes = [], pair = "";
    const setPair = (a, b) => {                    // upload the two shapes being blended
      const key = a + ">" + b;
      if (key === pair) return;
      pair = key;
      const put = (bf, data) => { gl.bindBuffer(gl.ARRAY_BUFFER, bf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); };
      put(B.from, shapes[a].P); put(B.to, shapes[b].P);
      put(B.cFrom, shapes[a].C); put(B.cTo, shapes[b].C);
      put(B.sFrom, shapes[a].S || ones); put(B.sTo, shapes[b].S || ones);
    };

    // sphere r=1.98, 64×48 — same vertex/index layout as three.js SphereGeometry (front faces CCW)
    const shell = (() => {
      const R = 1.98, ws = 64, hs = 48, pos = [], idx = [], grid = [];
      for (let iy = 0, n = 0; iy <= hs; iy++) {
        const row = [], v = iy / hs;
        for (let ix = 0; ix <= ws; ix++, n++) {
          const u = ix / ws;
          pos.push(-R * Math.cos(u * Math.PI * 2) * Math.sin(v * Math.PI), R * Math.cos(v * Math.PI), R * Math.sin(u * Math.PI * 2) * Math.sin(v * Math.PI));
          row.push(n);
        }
        grid.push(row);
      }
      for (let iy = 0; iy < hs; iy++) for (let ix = 0; ix < ws; ix++) {
        const a = grid[iy][ix + 1], b = grid[iy][ix], c = grid[iy + 1][ix], d = grid[iy + 1][ix + 1];
        if (iy !== 0) idx.push(a, b, d);
        if (iy !== hs - 1) idx.push(b, c, d);
      }
      return { bPos: buf(new Float32Array(pos)), bIdx: buf(new Uint16Array(idx), gl.ELEMENT_ARRAY_BUFFER), count: idx.length };
    })();

    let mesh = null;
    const meshTex = gl.createTexture();
    function buildPouch(img) {
      const g = pouchMesh(img);
      gl.getExtension("OES_element_index_uint");
      mesh = { ...g, bPos: buf(g.pos), bNrm: buf(g.nrm), bUv: buf(g.uv), bIdx: buf(g.idx, gl.ELEMENT_ARRAY_BUFFER) };
      gl.bindTexture(gl.TEXTURE_2D, meshTex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }

    // ---------- viewport ----------
    let W = 0, Hh = 0, dpr = 1, proj, uScale = 1;
    const maxDpr = () => Math.max(1, Math.min(devicePixelRatio || 1, (isMobile() ? 1.6 : 1.75) * TIER.dpr));
    dpr = maxDpr();
    const resize = () => {
      W = innerWidth; Hh = innerHeight;
      dpr = Math.min(dpr, maxDpr());
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(Hh * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      proj = perspective(FOV, W / Hh, 0.1, 100);
      uScale = (Hh * dpr * 0.5) / Math.tan(FOV / 2);
    };
    resize();
    addEventListener("resize", resize);

    // ---------- slots (scroll targets) ----------
    const targets = [
      { shape: 0, el: $("#slotLipo"), bead: 1.3, ib: 0.7 },
      { shape: 1, el: $("#slotPouch"), it: 0.32 },
    ];
    const visFrac = (r) => clamp01((Math.min(r.bottom, Hh) - Math.max(r.top, 0)) / Math.max(1, Math.min(r.height, Hh)));
    const pxToWorld = () => D0 / Hh;
    const centre = (r) => [(r.left + r.width / 2 - W / 2) * pxToWorld(), -(r.top + r.height / 2 - Hh / 2) * pxToWorld()];
    const fitScale = (r, box) => Math.min((r.width * pxToWorld()) / box[0], (r.height * pxToWorld()) / box[1]);

    // ---------- pointer ----------
    const ptr = { x: innerWidth / 2, y: innerHeight / 2, cx: innerWidth / 2, cy: innerHeight / 2, nx: 0, ny: 0, sx: 0, sy: 0, in: false };
    addEventListener("pointermove", (e) => {
      ptr.x = e.clientX; ptr.y = e.clientY;
      ptr.nx = (e.clientX / innerWidth) * 2 - 1; ptr.ny = (e.clientY / innerHeight) * 2 - 1;
      ptr.in = true;
    });
    document.addEventListener("pointerleave", () => (ptr.in = false));
    let tapUntil = 0;                                       // touch: tapping the pouch bursts it for 2.6s
    const pouchBox = { x: 0, y: 0, w: 0, h: 0, on: false };
    addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse" && pouchBox.on && Math.abs(e.clientX - pouchBox.x) < pouchBox.w && Math.abs(e.clientY - pouchBox.y) < pouchBox.h)
        tapUntil = performance.now() + 2600;
    });

    // ---------- state ----------
    const st = {
      started: false, fade: isStatic ? 1 : 0, fadeT0: 0,
      intro: isStatic ? 1 : 0, introT0: 0,                // swirl-in of the liposome the first time it is seen
      burst: 0, mr: 0, mouse: [99, 99], frameMs: 16, frames: 0,
    };
    const t0 = performance.now();
    let prev = t0;

    function frame(now) {
      if (!st.started || !shapes.length) return;
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const time = (now - t0) / 1000;
      const k = (base) => (isStatic ? 1 : 1 - Math.pow(1 - base, dt * 60));

      // adaptive resolution (as the original): average frame time; drop .25× if slow, raise if fast
      st.frameMs = lerp(st.frameMs, dt * 1000, 0.05);
      if (!isStatic && ++st.frames > 180 && st.frames % 150 === 0) {
        if (st.frameMs > 22 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); resize(); }
        else if (st.frameMs < 12 && dpr < maxDpr() && st.frames % 600 === 0) { dpr = Math.min(maxDpr(), dpr + 0.25); resize(); }
      }
      if (st.fade < 1) st.fade = power2Out(clamp01((now - st.fadeT0) / 1400));

      ptr.sx = lerp(ptr.sx, ptr.nx, k(0.05)); ptr.sy = lerp(ptr.sy, ptr.ny, k(0.05));
      ptr.cx = lerp(ptr.cx, ptr.x, k(0.18)); ptr.cy = lerp(ptr.cy, ptr.y, k(0.18));   // = cursor dot

      // which slot pair are we between, and how far?
      const rects = targets.map((t) => t.el.getBoundingClientRect());
      const ranges = targets.map((t, i) => {
        const r = rects[i];
        const a = r.top + (t.it ?? t.inset ?? 0) * r.height;
        return [a, Math.max(a, r.bottom - (t.ib ?? t.inset ?? 0) * r.height)];
      });
      const mid = Hh * 0.5;
      let y = 0;
      ranges.forEach((rg, i) => { if (rg[0] <= mid) y = i; });
      let w = 0;
      if (ranges[y][0] <= mid && mid > ranges[y][1] && y < targets.length - 1)
        w = clamp01((mid - ranges[y][1]) / Math.max(1, ranges[y + 1][0] - ranges[y][1]));
      const F = Math.min(targets.length - 1, y + 1);
      const A = targets[y], Bt = targets[F];
      const shA = A.shape, shB = Bt.shape;
      const g = inOut3(w);                                   // position blend
      let l = shA === shB ? 0 : smooth(range(w, 0.06, 0.94)); // shape blend

      // first sighting: beads swirl in from a wide scatter
      if (!st.introT0 && !isStatic && visFrac(rects[0]) > 0.3) st.introT0 = now;
      if (st.introT0 && st.intro < 1) st.intro = clamp01((now - st.introT0) / 2400);
      if (y > 0 && st.intro < 1) st.intro = 1;
      let swirl = 0.5;
      if (st.intro < 1 && shA === 0 && w < 0.05) { setPair(2, 0); l = inOut3(st.intro); swirl = 0.4; }
      else setPair(shA, shB);

      const SA = shapes[shA], SB = shapes[shB];
      const cA = centre(rects[y]), cB = centre(rects[F]);
      const pos = [lerp(cA[0], cB[0], g), lerp(cA[1], cB[1], g)];
      const introScale = st.intro < 1 ? 0.82 + 0.18 * inOut3(st.intro) : 1;
      const slotScale = lerp(fitScale(rects[y], SA.box), fitScale(rects[F], SB.box), g);
      // While the pouch bursts, the whole cloud (and every bead) shrinks so the bubble cloud is
      // about as wide as the pouch, exactly as the original: p = 1 + (min(1, w·1.15/3.7) − 1)·smooth(burst).
      // Uses last frame's burst value, like the original.
      const burstShrink = 1 + (Math.min(1, (pouchW * 1.15) / 3.7) - 1) * smooth(clamp01(st.burst));
      const scale = slotScale * introScale * burstShrink;

      const vis = Math.max(visFrac(rects[y]) * (1 - g * 0.999), visFrac(rects[F]) * g);
      const uVis = smooth(range(vis, 0, 0.45)) * (shA === shB ? 1 : 1 - 0.55 * Math.sin(Math.PI * w)) * st.fade;

      // rotation: shape pose + idle sway + pointer parallax
      const sway = lerp(SA.sway || 0, SB.sway || 0, l);
      const rx = lerp(SA.rx, SB.rx, l) + ptr.sy * 0.16 + sway * Math.sin(time * 0.3) * 0.06;
      const ry = lerp(SA.ry, SB.ry, l) + ptr.sx * 0.28 + sway * Math.sin(time * 0.25) * 0.2 + (1 - sway) * Math.sin(time * 0.35) * 0.08;
      const rz = -Math.pow(1 - st.intro, 2) * 1.6;

      // model matrix; off-centre objects get the original's perspective correction
      let model = rotScale(rx, ry, rz, scale);
      const e = Math.hypot(pos[0], pos[1]);
      if (e > 0.001) {
        const tt = Math.cos(Math.atan(e / CAM_Z)) - 1, ox = pos[0] / e, oy = pos[1] / e;
        model = mul(new Float32Array([1 + tt * ox * ox, tt * ox * oy, 0, 0, tt * ox * oy, 1 + tt * oy * oy, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), model);
      }
      model[12] = pos[0]; model[13] = pos[1];
      const view = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -CAM_Z, 1]);
      const mv = mul(view, model);

      // pouch weight → beads shrink away and the 3D pouch fades in
      const pouchAmt = (shA === 1 ? 1 - g : 0) + (shB === 1 ? g : 0);
      const shrink = smooth(range(pouchAmt, 0.78, 1));

      // hover / tap on the pouch bursts it back into beads
      const t = pxToWorld();
      pouchBox.x = W / 2 + pos[0] / t; pouchBox.y = Hh / 2 - pos[1] / t;
      pouchBox.w = (slotScale * pouchW * 0.5) / t; pouchBox.h = (slotScale * 1.8) / t;   // hit box ignores the burst shrink
      pouchBox.on = shrink > 0.9 && uVis > 0.5;
      const over = pouchBox.on && !reduceMotion &&
        ((finePointer && ptr.in && Math.abs(ptr.x - pouchBox.x) < pouchBox.w && Math.abs(ptr.y - pouchBox.y) < pouchBox.h) || now < tapUntil);
      st.burst = lerp(st.burst, over ? 1 : 0, k(over ? 0.045 : 0.06));
      const burst = st.burst < 0.002 ? 0 : st.burst;
      const cursor = $(".cursor");
      if (cursor) cursor.classList.toggle("is-pouch", over && finePointer);
      let uMix = l, uShrink = shrink, meshOpacity = shrink * uVis;
      if (burst > 0.001) {
        setPair(1, 0);
        uMix = burst * 0.86; swirl = 0.18;
        uShrink = shrink * (1 - smooth(range(burst, 0, 0.3)));
        meshOpacity *= 1 - smooth(range(burst, 0.02, 0.32));
      }

      // pointer in object space (the beads part around it)
      if (ptr.in && finePointer && burst < 0.05) {
        const inv = invert(model);
        const wx = (ptr.cx - W / 2) * t, wy = -(ptr.cy - Hh / 2) * t;
        st.mouse = [inv[0] * wx + inv[4] * wy + inv[12], inv[1] * wx + inv[5] * wy + inv[13]];
        st.mr = lerp(st.mr, 0.75, k(0.1));
      } else st.mr = lerp(st.mr, 0, k(0.1));

      // ---- draw ----
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (uVis < 0.005 && meshOpacity < 0.01) return;
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      const P = beads;
      gl.useProgram(P.p);
      const attr = (name, b, size) => {
        if (P.loc[name] === undefined || P.loc[name] < 0) return;
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.enableVertexAttribArray(P.loc[name]);
        gl.vertexAttribPointer(P.loc[name], size, gl.FLOAT, false, 0, 0);
      };
      attr("aFrom", B.from, 3); attr("aTo", B.to, 3); attr("aCFrom", B.cFrom, 3); attr("aCTo", B.cTo, 3);
      attr("aRnd", B.rnd, 4); attr("aSFrom", B.sFrom, 1); attr("aSTo", B.sTo, 1);
      gl.uniformMatrix4fv(P.loc.uMV, false, mv);
      gl.uniformMatrix4fv(P.loc.uProj, false, proj);
      gl.uniform1f(P.loc.uMix, uMix);
      gl.uniform1f(P.loc.uTime, time);
      gl.uniform1f(P.loc.uScale, uScale);
      gl.uniform1f(P.loc.uSwirl, swirl);
      gl.uniform1f(P.loc.uSize, 0.046 * lerp(A.bead || 1, Bt.bead || 1, g));
      gl.uniform1f(P.loc.uShrink, uShrink);
      gl.uniform1f(P.loc.uVis, uVis);
      gl.uniform1f(P.loc.uGS, scale);
      gl.uniform1f(P.loc.uMR, st.mr);
      gl.uniform1f(P.loc.uMaxPx, TIER.px);
      gl.uniform3f(P.loc.uMouse, st.mouse[0], st.mouse[1], 0);
      if (uVis > 0.005) gl.drawArrays(gl.POINTS, 0, V);
      for (const n of ["aFrom", "aTo", "aCFrom", "aCTo", "aRnd", "aSFrom", "aSTo"]) if (P.loc[n] >= 0) gl.disableVertexAttribArray(P.loc[n]);

      if (mesh && meshOpacity > 0.01) {
        const M = skin;
        gl.useProgram(M.p);
        const nm = invert(mv);                    // normal matrix = (MV⁻¹)ᵀ
        const nmT = new Float32Array([nm[0], nm[4], nm[8], 0, nm[1], nm[5], nm[9], 0, nm[2], nm[6], nm[10], 0, 0, 0, 0, 1]);
        gl.uniformMatrix4fv(M.loc.uMV, false, mv);
        gl.uniformMatrix4fv(M.loc.uProj, false, proj);
        gl.uniformMatrix4fv(M.loc.uNM, false, nmT);
        gl.uniform1f(M.loc.uOpacity, meshOpacity);
        gl.uniform3fv(M.loc.uBackCol, hex("#B04C1C"));
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, meshTex);
        gl.uniform1i(M.loc.uTex, 0);
        const a3 = (name, b, size) => {
          gl.bindBuffer(gl.ARRAY_BUFFER, b);
          gl.enableVertexAttribArray(M.loc[name]);
          gl.vertexAttribPointer(M.loc[name], size, gl.FLOAT, false, 0, 0);
        };
        a3("aPos", mesh.bPos, 3); a3("aNrm", mesh.bNrm, 3); a3("aUv", mesh.bUv, 2);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.bIdx);
        gl.uniform1f(M.loc.uBack, 1);
        gl.drawElements(gl.TRIANGLES, mesh.backCount, gl.UNSIGNED_INT, mesh.frontCount * 4);
        gl.uniform1f(M.loc.uBack, 0);
        gl.drawElements(gl.TRIANGLES, mesh.frontCount, gl.UNSIGNED_INT, 0);
        for (const n of ["aPos", "aNrm", "aUv"]) gl.disableVertexAttribArray(M.loc[n]);
      }

      // membrane shell: only while the cloud is (becoming) the liposome; fades in with the intro
      const lipoAmt = (shA === 0 ? 1 - g : 0) + (shB === 0 ? g : 0);
      const shellO = smooth(range(lipoAmt, 0.8, 1)) * st.intro * uVis;
      if (shellO > 0.01) {
        const Mb = membrane;
        gl.useProgram(Mb.p);
        const nm = invert(mv);
        gl.uniformMatrix4fv(Mb.loc.uMV, false, mv);
        gl.uniformMatrix4fv(Mb.loc.uProj, false, proj);
        gl.uniformMatrix4fv(Mb.loc.uNM, false, new Float32Array([nm[0], nm[4], nm[8], 0, nm[1], nm[5], nm[9], 0, nm[2], nm[6], nm[10], 0, 0, 0, 0, 1]));
        gl.uniform1f(Mb.loc.uO, shellO);
        gl.bindBuffer(gl.ARRAY_BUFFER, shell.bPos);
        gl.enableVertexAttribArray(Mb.loc.aPos);
        gl.vertexAttribPointer(Mb.loc.aPos, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, shell.bIdx);
        gl.depthMask(false);                       // transparent: test against beads, don't occlude
        gl.enable(gl.CULL_FACE);                   // front side only, like the original
        gl.drawElements(gl.TRIANGLES, shell.count, gl.UNSIGNED_SHORT, 0);
        gl.disable(gl.CULL_FACE);
        gl.depthMask(true);
        gl.disableVertexAttribArray(Mb.loc.aPos);
      }
    }
    ticker.add(frame);

    // The liposome needs no image, so it is built straight away and never waits on the pouch.
    // Until the pouch is ready, slot 1 reuses the liposome (the cloud simply stays a sphere).
    const lipo = liposome();
    shapes = [lipo, lipo, scatter(lipo)];                     // [0] liposome, [1] pouch, [2] intro scatter

    // The pouch needs the photo's pixels (bead colours, mesh shape, texture). Browsers block pixel
    // access to image files opened from file://, so the photo is embedded as a data URI
    // (js/pouch-data.js), which can be read on any protocol.
    const pouchImg = new Image();
    pouchImg.src = window.POUCH_VITC || "assets/images/pouch-vitc.webp";
    pouchImg.decode()
      .then(() => {
        shapes[1] = pouchShape(pouchImg);
        buildPouch(pouchImg);
        pair = "";                                            // force re-upload of the blended shapes
      })
      .catch((err) => console.warn("pouch unavailable, liposome only:", err));

    return {
      start() {
        st.started = true;
        st.fadeT0 = performance.now();
      },
    };
  }

  /* ------------------------------------------------------------------
     Cursor dot + marquee, driven by one animation loop
     ------------------------------------------------------------------ */
  function initLoop() {
    // cursor: trails the pointer (lerp .18 per 60fps frame), grows over links
    let cursor = null;
    const ptr = { x: innerWidth / 2, y: innerHeight / 2, cx: innerWidth / 2, cy: innerHeight / 2 };
    if (finePointer && !reduceMotion) {
      cursor = document.createElement("div");
      cursor.className = "cursor";
      cursor.setAttribute("aria-hidden", "true");
      document.body.appendChild(cursor);
      addEventListener("pointermove", (e) => {
        ptr.x = e.clientX;
        ptr.y = e.clientY;
        cursor.classList.add("is-on");
      });
      document.addEventListener("pointerleave", () => cursor.classList.remove("is-on"));
      document.addEventListener("pointerover", (e) =>
        cursor.classList.toggle("is-link", !!e.target.closest("a, button"))
      );
    }

    // marquee: drifts left at 60px/s while scrolling down (or idle), flips right when
    // scrolling up, and speeds up by 6px/s per px/frame of scroll velocity
    const marquee = $(".marquee");
    const track = $(".marquee__track");
    let half = track.scrollWidth / 2;
    let x = 0, dir = -1, visible = true;
    const measure = () => (half = track.scrollWidth / 2);
    addEventListener("resize", measure);
    document.fonts.ready.then(measure);
    new IntersectionObserver((e) => (visible = e[0].isIntersecting)).observe(marquee);

    let prev = performance.now();
    const frame = (now) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const k = (base) => 1 - Math.pow(1 - base, dt * 60); // frame-rate independent lerp

      if (cursor) {
        ptr.cx = lerp(ptr.cx, ptr.x, k(0.18));
        ptr.cy = lerp(ptr.cy, ptr.y, k(0.18));
        cursor.style.transform = `translate3d(${ptr.cx.toFixed(1)}px, ${ptr.cy.toFixed(1)}px, 0)`;
      }

      const vel = scroller.velocity;                 // smoothed-scroll velocity, px per 60fps frame
      if (Math.abs(vel) > 0.5) dir = vel > 0 ? -1 : 1;

      if (visible && !reduceMotion && half) {
        x += dir * (60 + Math.abs(vel) * 6) * dt;
        if (x < -half) x += half;
        if (x > 0) x -= half;
        track.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
      }
    };
    ticker.add(frame);
  }

  document.addEventListener("DOMContentLoaded", () => {
    initAnchors();
    initNav();
    initBadges();
    initScrollFx();
    try { particles = initParticles(); } catch (err) { console.warn("particles off:", err); }
    initLoop();
    initLoader();
  });
})();

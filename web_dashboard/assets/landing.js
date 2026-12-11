(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.NudgeLanding = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  // The landing page is a scroll story: each section pins a full-screen stage
  // while you scroll through it, and its progress p (0..1) drives parallax,
  // characters walking in, lines of text appearing and small props (sand,
  // tower windows, a constellation, the device ring). Reduced motion shows
  // every section in its finished state.

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  // Someone already signed in goes straight to the town rather than the sign-in page.
  function markSignedIn() {
    const go = root.document?.querySelector(".ls-nav-go");
    if (!go) return;
    try {
      if (root.localStorage?.getItem("nudgeActiveDemoUserId")) {
        go.textContent = "進入小鎮";
        go.href = "town.html";
      }
    } catch { /* storage may be blocked; keep 登入 */ }
  }
  if (root.document) {
    if (root.document.readyState === "loading") root.document.addEventListener("DOMContentLoaded", markSignedIn);
    else markSignedIn();
  }

  /** How far (0..1) the page has scrolled through a pinned section. */
  function progress(top, height, viewport) {
    const run = Math.max(1, height - viewport);
    return clamp(-top / run);
  }

  /** "x,y x,y" + "a,b" → position at p, and whether it is still moving. */
  function along(path, span, p) {
    const pts = String(path).trim().split(/\s+/).map(s => s.split(',').map(Number));
    const [a, b] = String(span || '0,1').split(',').map(Number);
    const t = clamp((p - a) / Math.max(0.001, b - a));
    const seg = Math.max(0, Math.min(pts.length - 2, Math.floor(t * (pts.length - 1))));
    const local = t * (pts.length - 1) - seg;
    const [x0, y0] = pts[seg], [x1, y1] = pts[seg + 1] || pts[seg];
    return { x: x0 + (x1 - x0) * local, y: y0 + (y1 - y0) * local, moving: t > 0 && t < 1, dx: x1 - x0, dy: y1 - y0 };
  }

  /** Cover a sw×sh screen with art of this aspect, keeping `focus` (0..1 across) in view. */
  function cover(sw, sh, aspect, focus = 0.5) {
    const w = Math.max(sw, sh * aspect), h = w / aspect;
    const left = clamp(sw / 2 - focus * w, sw - w, 0);
    return { width: w, height: h, left, top: (sh - h) / 2 };
  }

  const NIGHT = [[27, 21, 48], [52, 34, 84], [96, 58, 110]];
  const DAWN = [[92, 112, 186], [214, 146, 168], [255, 206, 150]];
  /** Sky bands from night (p = 0) to dawn (p = 1). */
  function skyAt(p) {
    const k = clamp(p);
    return NIGHT.map((c, i) => c.map((v, j) => Math.round(v + (DAWN[i][j] - v) * k)));
  }

  /** How many tower windows are lit at p. */
  function litWindows(count, p) { return Math.round(clamp((p - 0.15) / 0.6) * count); }

  const helpers = { clamp, progress, along, cover, skyAt, litWindows };
  const doc = root.document;
  if (!doc || !doc.body || !doc.querySelector?.('.ls-scene')) return helpers;

  const media = root.matchMedia?.('(prefers-reduced-motion: reduce)');
  const reduced = () => Boolean(media?.matches);
  const wideScreen = () => root.innerWidth > 560 && root.innerWidth / Math.max(1, root.innerHeight) >= 1.05;
  const scenes = [...doc.querySelectorAll('.ls-scene')];
  const bar = doc.querySelector('.ls-progress i');
  const ART_ASPECT = new Map();

  // ---- art: wide or tall per screen ----
  function pickArt() {
    const wide = wideScreen();
    doc.body.dataset.layout = wide ? 'wide' : 'tall';
    for (const img of doc.querySelectorAll('.ls-layer')) {
      const src = (wide ? img.dataset.wide : img.dataset.tall) || img.dataset.wide;
      if (img.getAttribute('src') !== src) img.src = src;
    }
    for (const s of scenes) {
      const img = s.querySelector('.ls-art-img');
      if (!img) continue;
      const src = (wide ? s.dataset.wide : s.dataset.tall) || s.dataset.wide;
      if (img.getAttribute('src') !== src) {
        img.onload = () => { ART_ASPECT.set(s, img.naturalWidth / img.naturalHeight); fitArt(s); dirty = true; kick(); };
        img.src = src;
      }
    }
  }
  function fitArt(s) {
    const art = s.querySelector('.ls-art');
    if (!art) return;
    const stage = s.querySelector('.ls-stage');
    const a = ART_ASPECT.get(s) || 1.5;
    const focus = wideScreen() ? 0.5 : Number(s.dataset.focus || 0.5);
    const box = cover(stage.clientWidth, stage.clientHeight, a, focus);
    Object.assign(art.style, { width: box.width + 'px', height: box.height + 'px', left: box.left + 'px', top: box.top + 'px' });
  }

  // ---- characters ----
  const actors = [...doc.querySelectorAll('.ls-actor')].map(el => {
    const scene = el.closest('.ls-scene');
    const size = () => Math.round(Math.max(80, Math.min(160, scene.querySelector('.ls-stage').clientHeight * 0.18)));
    let player = null, anim = '', s = 0;
    function ensure() {
      const want = size();
      if (player && want === s) return;
      s = want;
      player?.destroy?.();
      el.style.setProperty('--actor', want + 'px');
      if (root.NudgeSpritePlayer) player = root.NudgeSpritePlayer.characterPlayer(el, el.dataset.who, { animation: 'idle', size: want });
      anim = 'idle';
    }
    function play(name) {
      if (!player || name === anim) return;
      anim = name;
      player.play(name);
    }
    function update(p) {
      ensure();
      const at = along(el.dataset.path, el.dataset.span, p);
      el.style.left = at.x * 100 + '%';
      el.style.top = at.y * 100 + '%';
      if (at.moving && !reduced()) {
        const dir = Math.abs(at.dx) > Math.abs(at.dy) ? (at.dx > 0 ? 'walk_right' : 'walk_left') : (at.dy > 0 ? 'walk_down' : 'walk_up');
        play(dir);
      } else {
        const end = Number(String(el.dataset.span || '0,1').split(',')[1]);
        play(p >= end && el.dataset.end ? el.dataset.end : 'idle');
      }
    }
    return { el, scene, update, reset: () => { s = 0; } };
  });

  // ---- props drawn per scene ----
  // Each window starts dark and lights up as more people join (fractions of the art).
  const TOWER = {
    wide: { x: 0.524, w: 0.058, h: 0.066, ys: [0.63, 0.542, 0.458, 0.37, 0.286, 0.198] },
    tall: { x: 0.617, w: 0.134, h: 0.064, ys: [0.656, 0.563, 0.47, 0.378, 0.289, 0.196] },
  };
  function towerWindows(s) {
    const box = s.querySelector('.ls-windows');
    if (!box || box.childElementCount) return;
    const t = TOWER[wideScreen() ? 'wide' : 'tall'];
    for (const y of t.ys) {
      const w = doc.createElement('i');
      Object.assign(w.style, { left: t.x * 100 + '%', top: y * 100 + '%', width: t.w * 100 + '%', height: t.h * 100 + '%' });
      box.append(w);
    }
  }
  const STARS = [[14, 30], [30, 14], [48, 24], [62, 10], [78, 22], [94, 12], [106, 30]];
  function constellation(s, p, t) {
    const c = s.querySelector('.ls-constellation');
    const g = c?.getContext?.('2d');
    if (!g) return;
    if (c.width !== 120) { c.width = 120; c.height = 48; }
    g.clearRect(0, 0, 120, 48);
    const shown = Math.round(clamp((p - 0.1) / 0.55) * STARS.length);
    g.fillStyle = '#ffe7a8';
    for (let i = 0; i < shown; i++) {
      const [x, y] = STARS[i];
      if (i > 0) {
        const [px, py] = STARS[i - 1];
        const steps = Math.max(Math.abs(x - px), Math.abs(y - py));
        for (let k = 0; k <= steps; k += 2) g.fillRect(Math.round(px + (x - px) * k / steps), Math.round(py + (y - py) * k / steps), 1, 1);
      }
      const tw = reduced() ? 0 : Math.round(Math.sin(t / 300 + i) + 1);
      g.fillRect(x - 1 - tw, y, 3 + tw * 2, 1);
      g.fillRect(x, y - 1 - tw, 1, 3 + tw * 2);
    }
  }

  // ---- the opening sky ----
  const sky = doc.querySelector('.ls-sky');
  const CLOUDS = [[0.1, 0.18, 0.18], [0.55, 0.1, 0.24], [0.8, 0.26, 0.14]];
  function drawSky(p, t) {
    const g = sky?.getContext?.('2d');
    if (!g) return;
    const W = 160, H = Math.max(8, Math.round(160 * sky.clientHeight / Math.max(1, sky.clientWidth)));
    if (sky.width !== W || sky.height !== H) { sky.width = W; sky.height = H; }
    const bands = skyAt(p), n = 6;
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1);
      const [a, b] = k < 0.5 ? [bands[0], bands[1]] : [bands[1], bands[2]];
      const f = k < 0.5 ? k * 2 : (k - 0.5) * 2;
      g.fillStyle = `rgb(${a.map((v, j) => Math.round(v + (b[j] - v) * f)).join(',')})`;
      g.fillRect(0, Math.floor(i * H / n), W, Math.ceil(H / n) + 1);
    }
    const starAlpha = 1 - clamp(p * 1.4);
    for (let i = 0; starAlpha > 0 && i < 60; i++) {
      if (!reduced() && (Math.floor(t / 400) + i) % 11 === 0) continue;
      g.fillStyle = `rgba(255,244,220,${starAlpha})`;
      g.fillRect((i * 97) % W, (i * 53) % Math.round(H * 0.55), 1, 1);
    }
    const sunY = H * (0.62 - 0.3 * clamp(p));
    g.fillStyle = `rgba(255, 214, 140, ${clamp(p * 1.5)})`;
    g.fillRect(W / 2 - 6, sunY - 6, 12, 12);
    g.fillRect(W / 2 - 8, sunY - 4, 16, 8);
    g.fillStyle = `rgba(255, 236, 246, ${0.12 + 0.3 * clamp(p)})`;
    for (const [x0, y0, w0] of CLOUDS) {
      const x = ((x0 + (reduced() ? 0 : t / 90000)) % 1.2 - 0.1) * W, w = w0 * W, y = y0 * H;
      g.fillRect(Math.round(x), Math.round(y), Math.round(w * 0.6), 1);
      g.fillRect(Math.round(x + w * 0.15), Math.round(y - 1), Math.round(w * 0.3), 1);
    }
  }

  // ---- the frame loop ----
  let raf = 0, dirty = true;
  function frame(t) {
    raf = 0;
    const vh = root.innerHeight;
    const done = reduced();
    for (const s of scenes) {
      const r = s.getBoundingClientRect();
      const p = done ? 1 : progress(r.top, r.height, vh);
      const near = r.bottom > -vh * 0.5 && r.top < vh * 1.5;
      s.style.setProperty('--p', p.toFixed(4));
      if (!near && !dirty) continue;
      for (const el of s.querySelectorAll('[data-at]')) el.classList.toggle('is-on', p >= Number(el.dataset.at));
      const kind = s.dataset.scene;
      if (kind === 'open') {
        drawSky(p, t);
        for (const img of s.querySelectorAll('.ls-layer')) {
          const d = Number(img.dataset.depth || 0);
          // the camera pushes into the town: near layers grow fastest, nothing slides off the edge
          img.style.transform = `translate3d(0, ${(p * d * 4).toFixed(2)}vh, 0) scale(${(1 + p * d * 0.7).toFixed(4)})`;
        }
      } else if (kind === 'tower') {
        towerWindows(s);
        const wins = s.querySelectorAll('.ls-windows i');
        const lit = litWindows(wins.length, p);
        wins.forEach((w, i) => w.classList.toggle('is-lit', i < lit));
      } else if (kind === 'stars') {
        constellation(s, p, t);
      } else if (kind === 'desk') {
        const timer = s.querySelector('.ls-timer');
        const left = Math.round((1 - clamp((p - 0.15) / 0.7)) * 25 * 60);
        if (timer) timer.textContent = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
      }
      for (const a of actors) if (a.scene === s) a.update(p);
    }
    if (bar) {
      const max = doc.documentElement.scrollHeight - vh;
      bar.style.transform = `scaleX(${max > 0 ? clamp(root.scrollY / max) : 1})`;
    }
    dirty = false;
    if (!done && !doc.hidden) raf = root.requestAnimationFrame(frame);
  }
  function kick() { if (!raf) raf = root.requestAnimationFrame(frame); }
  function relayout() {
    pickArt();
    for (const s of scenes) fitArt(s);
    for (const a of actors) a.reset();
    doc.querySelectorAll('.ls-windows').forEach(b => { b.textContent = ''; });
    dirty = true;
    if (reduced()) { if (raf) root.cancelAnimationFrame(raf); raf = 0; frame(0); } else kick();
  }
  root.addEventListener('resize', () => root.setTimeout(relayout, 120));
  doc.addEventListener('visibilitychange', () => { if (!doc.hidden) kick(); });
  media?.addEventListener?.('change', relayout);
  doc.body.classList.add('ls-ready');
  relayout();
  return helpers;
});

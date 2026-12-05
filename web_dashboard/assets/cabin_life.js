(function (root) {
  'use strict';
  // Cabin 3.0 (J4) on top of cabin.js, without touching its data flow:
  // the
  // companion's day by the real clock (stretch at dawn, desk, snack at noon,
  // the window at dusk, asleep on the rug at night), curtains that half-draw
  // at night, a lamp that lights
  // the room, a ticking wall clock, books that slide out, a pet that tags
  // along, and dust or ivy in front. Reduced motion: one still frame.
  const doc = root.document;
  const stage = doc?.getElementById('cabinStage');
  const core = root.NudgeWorldLifeCore;
  const life = root.NudgeWorldLife;
  if (!stage || !core) return;

  const media = root.matchMedia?.('(prefers-reduced-motion: reduce)');
  const reduced = () => Boolean(media?.matches);
  const SPOTS = {
    tall: { clock: [0.19, 0.216, 0.1, 0.0563], folded: [0.72, 0.6, 0.15, 0.07] },
    wide: { clock: [0.337, 0.15, 0.044, 0.066], folded: [0.66, 0.63, 0.07, 0.09] },
  };
  const hour = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
  const wide = () => stage.dataset.layout === 'wide';

  stage.classList.add('cl-on');
  const make = (tag, cls) => { const n = doc.createElement(tag); n.className = cls; n.setAttribute('aria-hidden', 'true'); return n; };
  const near = make('canvas', 'cl-near');
  const light = make('div', 'cl-light');
  const clock = make('canvas', 'cl-clock');
  const drape = make('div', 'cl-drape');
  drape.append(make('i', 'cl-drape-l'), make('i', 'cl-drape-r'));
  const actors = make('div', 'cl-actors');
  stage.append(actors, drape, clock, light, near);

  // The companion stays cabin.js's own character (its pose art). When it is
  // idle, the day's routine adds a small motion: stretch at dawn, snack at
  // noon, a look out of the window at dusk, sitting at night.
  const button = doc.getElementById('cabinCompanion');
  let curtainOpen = null, lampOn = true;
  function pos() { return [parseFloat(button.style.left) / 100 || 0.5, parseFloat(button.style.top) / 100 || 0.72]; }
  function routine() {
    if (button.dataset.pose && button.dataset.pose !== 'idle') { delete button.dataset.routine; return; }
    const r = core.routineAt(hour()).act;
    if (['stretch', 'snack', 'look', 'sit'].includes(r)) button.dataset.routine = r;
    else delete button.dataset.routine;
  }

  const pet = root.NudgePets?.follow(actors, () => pos(), { reduced, size: 144 });

  function place(n, r) {
    Object.assign(n.style, { left: r[0] * 100 + '%', top: r[1] * 100 + '%', width: r[2] * 100 + '%', height: r[3] * 100 + '%' });
  }
  function layoutProps() {
    const S = SPOTS[wide() ? 'wide' : 'tall'];
    place(clock, S.clock);
    const curtain = stage.querySelector('img[data-slot="curtain"]');
    if (curtain) {
      drape.style.left = curtain.style.left; drape.style.top = curtain.style.top;
      drape.style.width = curtain.style.width; drape.style.height = curtain.style.height;
    }
    const lamp = stage.querySelector('img[data-slot="lamp"]');
    if (lamp) {
      light.style.setProperty('--cl-lamp-x', `${parseFloat(lamp.style.left) + parseFloat(lamp.style.width) / 2}%`);
      light.style.setProperty('--cl-lamp-y', `${parseFloat(lamp.style.top) + parseFloat(lamp.style.height) / 3}%`);
    }
    const h = hour();
    const shouldOpen = curtainOpen ?? core.daylight(h) > 0.2;
    stage.classList.toggle('cl-curtain-closed', !shouldOpen);
    lampOn = !stage.classList.contains('is-lamp-off');
    light.style.setProperty('--cl-dark', String((1 - core.daylight(h)) * (lampOn ? 0.18 : 0.42)));
    light.classList.toggle('is-lamp', lampOn && core.daylight(h) < 0.6);
    stage.dataset.phase = core.phaseAt(h);
  }

  function drawClock(g, w, h) {
    g.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2, r = Math.min(w, h) / 2 - 1;
    const disc = (radius, color) => { g.fillStyle = color; g.beginPath(); g.arc(cx, cy, radius, 0, Math.PI * 2); g.fill(); };
    disc(r, '#3a2216');
    disc(r * 0.93, '#8a5a34');
    disc(r * 0.78, '#f6e7c8');
    g.lineCap = 'round';
    const line = (a, from, to, width, color) => {
      g.strokeStyle = color;
      g.lineWidth = Math.max(1, r * width);
      g.beginPath();
      g.moveTo(cx + Math.sin(a) * r * from, cy - Math.cos(a) * r * from);
      g.lineTo(cx + Math.sin(a) * r * to, cy - Math.cos(a) * r * to);
      g.stroke();
    };
    for (let i = 0; i < 12; i++) line(i / 12 * Math.PI * 2, i % 3 ? 0.68 : 0.6, 0.71, i % 3 ? 0.04 : 0.08, '#8a5a34');
    const d = new Date();
    line(((d.getHours() % 12) + d.getMinutes() / 60) / 12 * Math.PI * 2, 0, 0.38, 0.11, '#2a1a14');
    line((d.getMinutes() + d.getSeconds() / 60) / 60 * Math.PI * 2, 0, 0.58, 0.07, '#2a1a14');
    line(d.getSeconds() / 60 * Math.PI * 2, 0, 0.6, 0.03, '#d8452e');
    disc(r * 0.08, '#2a1a14');
  }

  const PX = 3;
  function fit(c, div = PX) {
    const w = Math.max(8, Math.ceil(c.clientWidth / div)), h = Math.max(8, Math.ceil(c.clientHeight / div));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    return [w, h];
  }
  let frameNo = 0;
  function paint() {
    if (!stage.clientWidth || !stage.clientHeight) return;
    const S = SPOTS[wide() ? 'wide' : 'tall'];
    const gn = near.getContext('2d');
    if (gn && life) {
      const [w, h] = fit(near);
      gn.clearRect(0, 0, w, h);
      life.drawNear(gn, w, h, frameNo, { fall: core.phaseAt(hour()) === 'night' ? 'fireflies' : 'dust', count: 14 });
    }
    const gc = clock.getContext('2d');
    if (gc) { const [w, h] = fit(clock, 1 / Math.min(root.devicePixelRatio || 1, 2)); drawClock(gc, w, h); }
    layoutProps();
  }

  let raf = 0, lastPaint = 0;
  function loop(now) {
    raf = 0;
    if (doc.hidden || reduced()) return;
    const p = pos();
    routine();
    pet?.update(p, now);
    if (now - lastPaint > 1000 / 12) { lastPaint = now; frameNo++; paint(); }
    raf = root.requestAnimationFrame(loop);
  }
  function sync() {
    if (reduced()) {
      if (raf) root.cancelAnimationFrame(raf);
      raf = 0;
      routine();
      pet?.update(pos(), 0);
      paint();
    } else if (!raf && !doc.hidden) raf = root.requestAnimationFrame(loop);
  }

  // Furniture answers: curtains draw, books slide out, lamp brightens.
  stage.addEventListener('click', e => {
    const t = e.target.closest?.('.cabin-touch');
    if (!t) return;
    const label = t.getAttribute('aria-label') || '';
    if (label.startsWith('窗戶')) {
      curtainOpen = !(curtainOpen ?? core.daylight(hour()) > 0.2);
    } else if (label.startsWith('書架')) {
      const books = stage.querySelector('img[data-slot="books"]');
      if (books && !reduced()) { books.classList.remove('cl-pull'); void books.offsetWidth; books.classList.add('cl-pull'); }
    }
    root.setTimeout(paint, 30);
  }, true);

  if (root.ResizeObserver) new root.ResizeObserver(() => {
    if (reduced()) paint();
  }).observe(stage);
  doc.addEventListener('visibilitychange', sync);
  media?.addEventListener?.('change', sync);
  root.addEventListener('resize', () => root.setTimeout(paint, 150));
  root.addEventListener('nudge-cabin-layout', () => root.setTimeout(paint, 0));
  root.NudgeCabinLife = Object.freeze({ paint, routine: () => core.routineAt(hour()) });
  sync();
})(typeof globalThis !== 'undefined' ? globalThis : this);

(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.NudgeDeck = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  // Full-screen animated slides for the project presentation. ← → (or the
  // buttons, a swipe, PageUp/PageDown, Home/End) turn pages; each slide's art
  // settles in, its lines appear one by one and its characters walk in and
  // act. Reduced motion shows every slide finished. The speaker notes below
  // keep using town_tools.js.

  /** Next index after a key, or null if the key does not turn pages. */
  function keyStep(key, index, total) {
    if (['ArrowRight', 'PageDown', ' '].includes(key)) return Math.min(total - 1, index + 1);
    if (['ArrowLeft', 'PageUp'].includes(key)) return Math.max(0, index - 1);
    if (key === 'Home') return 0;
    if (key === 'End') return total - 1;
    return null;
  }
  /** The slide index named by a #3 style hash (1-based), clamped. */
  function fromHash(hash, total) {
    const n = Number(String(hash || '').replace('#', ''));
    return Number.isInteger(n) && n >= 1 ? Math.min(total, n) - 1 : 0;
  }
  /** A counter's value at time t (ms) of a d ms count-up, in whole steps. */
  function countAt(target, t, d = 1200) {
    const k = Math.min(1, Math.max(0, t / d));
    return Math.round(target * (1 - Math.pow(1 - k, 3)));
  }
  const api = { keyStep, fromHash, countAt };
  const doc = root.document;
  if (!doc?.querySelector?.('.deck-slide')) return api;

  const slides = [...doc.querySelectorAll('.deck-slide')];
  const reduced = () => Boolean(root.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const wide = () => root.innerWidth >= 860 && root.innerWidth / Math.max(1, root.innerHeight) >= 1.05;
  const $ = id => doc.getElementById(id);
  let index = -1;
  $('deckTotal').textContent = String(slides.length);

  for (const s of slides) {
    const art = doc.createElement('div');
    art.className = 'deck-art';
    art.setAttribute('aria-hidden', 'true');
    s.prepend(art);
    s.setAttribute('aria-hidden', 'true');
  }
  function paintArt() {
    for (const s of slides) {
      const src = (!wide() && s.dataset.artTall) || s.dataset.art;
      s.querySelector('.deck-art').style.backgroundImage = `url("${src}")`;
    }
  }
  const dots = slides.map((s, i) => {
    const b = doc.createElement('button');
    b.type = 'button';
    b.className = 'deck-dot';
    b.setAttribute('aria-label', `第 ${i + 1} 頁：${s.getAttribute('aria-label')}`);
    b.addEventListener('click', () => go(i));
    $('deckDots').append(b);
    return b;
  });

  // ---- actors ----
  const actors = new Map();
  function actorsFor(s) {
    if (actors.has(s)) return actors.get(s);
    const list = [...s.querySelectorAll('.deck-actor')].map(el => {
      const size = Math.round(Math.max(88, Math.min(168, root.innerHeight * 0.19)));
      el.style.setProperty('--actor', size + 'px');
      const player = root.NudgeSpritePlayer?.characterPlayer(el, el.dataset.who, { animation: 'idle', size });
      return { el, player };
    });
    actors.set(s, list);
    return list;
  }
  const timers = [];
  function later(fn, ms) { timers.push(root.setTimeout(fn, ms)); }
  function act(s) {
    for (const { el, player } of actorsFor(s)) {
      const [fx, fy] = el.dataset.from.split(',').map(Number);
      const [tx, ty] = el.dataset.at.split(',').map(Number);
      if (reduced()) {
        Object.assign(el.style, { left: tx + '%', top: ty + '%', transition: 'none' });
        player?.play(el.dataset.end || 'idle');
        continue;
      }
      Object.assign(el.style, { left: fx + '%', top: fy + '%', transition: 'none' });
      const dir = Math.abs(tx - fx) >= Math.abs(ty - fy) ? (tx > fx ? 'walk_right' : 'walk_left') : (ty > fy ? 'walk_down' : 'walk_up');
      player?.play(dir);
      later(() => { Object.assign(el.style, { transition: 'left 1.2s linear, top 1.2s linear', left: tx + '%', top: ty + '%' }); }, 60);
      later(() => player?.play(el.dataset.end || 'idle'), 1300);
    }
  }
  function count(s) {
    for (const b of s.querySelectorAll('[data-count]')) {
      const target = Number(b.dataset.count);
      if (reduced()) { b.textContent = target.toLocaleString('zh-TW'); continue; }
      const start = root.performance.now();
      const tick = () => {
        const t = root.performance.now() - start;
        b.textContent = countAt(target, t).toLocaleString('zh-TW');
        if (t < 1300 && slides[index] === s) root.requestAnimationFrame(tick);
      };
      later(tick, 500);
    }
  }
  function stars(s) {
    const c = s.querySelector('.deck-stars');
    const g = c?.getContext?.('2d');
    if (!g) return;
    c.width = 120; c.height = 48;
    const pts = [[14, 30], [30, 14], [48, 24], [62, 10], [78, 22], [94, 12], [106, 30]];
    g.clearRect(0, 0, 120, 48);
    g.fillStyle = '#ffe7a8';
    pts.forEach(([x, y], i) => later(() => {
      if (i > 0) {
        const [px, py] = pts[i - 1];
        const n = Math.max(Math.abs(x - px), Math.abs(y - py));
        for (let k = 0; k <= n; k += 2) g.fillRect(Math.round(px + (x - px) * k / n), Math.round(py + (y - py) * k / n), 1, 1);
      }
      g.fillRect(x - 2, y, 5, 1);
      g.fillRect(x, y - 2, 1, 5);
    }, reduced() ? 0 : 400 + i * 260));
  }

  function go(next, { focus = false } = {}) {
    next = Math.max(0, Math.min(slides.length - 1, next));
    if (next === index) return;
    timers.splice(0).forEach(t => root.clearTimeout(t));
    const back = next < index;
    slides.forEach((s, i) => {
      s.classList.toggle('is-current', i === next);
      s.classList.toggle('is-past', i < next);
      s.setAttribute('aria-hidden', String(i !== next));
      s.toggleAttribute('inert', i !== next);
    });
    dots.forEach((d, i) => d.setAttribute('aria-current', i === next ? 'step' : 'false'));
    doc.body.dataset.direction = back ? 'back' : 'forward';
    index = next;
    $('deckNow').textContent = String(index + 1);
    $('deckPrev').disabled = index === 0;
    $('deckNext').disabled = index === slides.length - 1;
    const s = slides[index];
    s.querySelectorAll('.deck-in').forEach((el, i) => el.style.setProperty('--i', String(i)));
    act(s);
    count(s);
    stars(s);
    root.NudgeSfx?.play?.('page');
    if (root.history?.replaceState) root.history.replaceState(null, '', '#' + (index + 1));
    if (focus) s.querySelector('h1, h2')?.focus?.();
  }

  $('deckPrev').addEventListener('click', () => go(index - 1));
  $('deckNext').addEventListener('click', () => go(index + 1));
  doc.addEventListener('keydown', e => {
    if (e.target.closest?.('input, textarea, select, details[open]')) return;
    const n = keyStep(e.key, index, slides.length);
    if (n === null) return;
    e.preventDefault();
    go(n);
  });
  let touchX = null;
  doc.addEventListener('touchstart', e => { touchX = e.touches[0]?.clientX ?? null; }, { passive: true });
  doc.addEventListener('touchend', e => {
    if (touchX === null) return;
    const dx = (e.changedTouches[0]?.clientX ?? touchX) - touchX;
    touchX = null;
    if (Math.abs(dx) > 50) go(index + (dx < 0 ? 1 : -1));
  });
  root.addEventListener('resize', paintArt);
  slides.forEach(s => s.querySelector('h1, h2')?.setAttribute('tabindex', '-1'));
  paintArt();
  doc.body.classList.add('deck-ready');
  go(fromHash(root.location?.hash, slides.length));
  return api;
});

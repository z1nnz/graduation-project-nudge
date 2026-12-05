// The character the signed-in person chose: who it is (watch) and a small
// standing / walking figure of it (player) for the scenes to show.
(function (root) {
  'use strict';
  const doc = root.document;
  if (!doc) return;
  const media = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const still = () => media.matches;
  const el = tag => doc.createElement(tag);

  const listeners = new Set();
  let connected = false, known = false, current = null;
  function tell(face) { known = true; current = face; for (const f of listeners) f(face); }
  function connect() {
    if (connected || !root.firebase?.apps?.length) return;
    connected = true;
    const auth = root.firebase.auth();
    auth.onAuthStateChanged(user => {
      if (!user || user.isAnonymous) { tell(null); return; }
      root.firebase.firestore().collection('users').doc(user.uid).get().then(snap => {
        if (auth.currentUser?.uid !== user.uid) return;
        const face = snap.data()?.avatarProfile?.faceShapeIndex;
        tell(Number.isInteger(face) && face >= 0 && face < 18 ? face : null);
      }).catch(() => {});
    });
  }
  /** Calls onFace(index or null) now if known and on every account change. Returns a stop function. */
  function watch(onFace) {
    listeners.add(onFace);
    if (known) onFace(current);
    doc.addEventListener('firebase-ready', connect);
    root.addEventListener('load', connect);
    connect();
    return () => listeners.delete(onFace);
  }

  /** Somebody just changed character here: show it everywhere on the page. */
  function set(face) { tell(face); }

  const WALK_FACES = new Set([0, 3, 6, 9, 12, 15]);
  const faceCanvas = new Map();
  /** The art cropped to what is painted, so every character stands on the floor. */
  function faceArt(path) {
    if (!faceCanvas.has(path)) faceCanvas.set(path, new Promise((resolve, reject) => {
      const img = new root.Image();
      img.onerror = reject;
      img.onload = () => {
        const k = 256 / Math.max(img.naturalWidth, img.naturalHeight);
        const c = el('canvas');
        c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(img, 0, 0, c.width, c.height);
        const data = g.getImageData(0, 0, c.width, c.height).data;
        let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
        for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
          if (data[(y * c.width + x) * 4 + 3] < 40) continue;
          if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
        if (x1 < x0) { reject(new Error('empty art')); return; }
        resolve({ img: c, x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 });
      };
      img.src = path;
    }));
    return faceCanvas.get(path);
  }
  /** Same calls as a sprite player: play, stop, destroy. */
  async function player(host, face) {
    const stand = await faceArt(`assets/avatar/characters/character_${face}.webp`);
    const steps = WALK_FACES.has(face)
      ? await Promise.all(['a', 'p', 'b', 'p'].map(n => faceArt(`assets/avatar/poses/walk_${face}_${n}.webp`))).catch(() => null)
      : null;
    const canvas = el('canvas');
    canvas.className = 'living-face';
    canvas.width = canvas.height = 216;
    const g = canvas.getContext('2d');
    let timer = null, anim = 'idle', tick = 0;
    function paint() {
      const walking = /^(walk|run)/.test(anim), side = walking && /(left|right)$/.test(anim);
      const art = side && steps ? steps[tick % 4] : stand;
      const bob = still() ? 0 : walking ? (tick % 2) * 4 : anim === 'idle' || anim === 'talk' ? (tick % 8 < 4 ? 0 : 2) : (tick % 2) * 12;
      const h = 200 - (walking ? 0 : bob / 2), w = Math.min(212, art.w * 200 / art.h);
      g.clearRect(0, 0, 216, 216);
      g.save();
      if (/left$/.test(anim)) { g.translate(216, 0); g.scale(-1, 1); }
      g.drawImage(art.img, art.x, art.y, art.w, art.h, (216 - w) / 2, 214 - h - (walking || anim === 'idle' || anim === 'talk' ? 0 : bob), w, h);
      g.restore();
    }
    const api = {
      node: canvas,
      play(name, options = {}) {
        anim = name; tick = 0; root.clearInterval(timer); paint();
        if (!still()) timer = root.setInterval(() => { if (doc.hidden) return; tick++; paint(); }, 125);
        if (options.onEnd) root.setTimeout(options.onEnd, 600);
      },
      stop() { root.clearInterval(timer); },
      destroy() { root.clearInterval(timer); canvas.remove(); },
    };
    host.replaceChildren(canvas);
    api.play('idle');
    return api;
  }

  /**
   * A sprite on [host] that starts as makeStandIn() and turns into the
   * signed-in person's own character once it is known.
   */
  function sprite(host, makeStandIn) {
    let inner = makeStandIn(), gone = false, wanted = null, last = ['idle'], stopped = false;
    const unwatch = watch(async face => {
      wanted = face;
      const next = face == null ? null : await player(el('span'), face).catch(() => null);
      if (gone || wanted !== face) { next?.destroy(); return; }
      inner?.destroy?.();
      host.querySelector(':scope > .living-face')?.remove();
      if (next) {
        host.style.backgroundImage = 'none';
        next.node.style.cssText = 'display:block;width:100%;height:100%';
        host.append(next.node);
        inner = next;
      } else inner = makeStandIn();
      inner?.play(...last);
      if (stopped) inner?.stop();
    });
    return {
      play(...args) { last = args; stopped = false; inner?.play(...args); },
      stop() { stopped = true; inner?.stop?.(); },
      destroy() { gone = true; unwatch(); inner?.destroy?.(); },
    };
  }

  root.NudgeChosenCharacter = Object.freeze({ watch, set, player, sprite });
})(typeof globalThis !== 'undefined' ? globalThis : this);

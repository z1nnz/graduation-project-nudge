(function(root) {
  'use strict';
  // Nudge companion town: a walkable pixel map. Each building opens a panel
  // of Web features taken from the world entry contract (town_routes.js);
  // movement rules live in town_core.js. Nothing here writes rewards:
  // break-game scores stay local and every gate stays on the target page.
  const core = root.NudgeTownCore;
  const gameCore = root.NudgeTownGameCore;
  const routes = root.NudgeTownRoutes;
  const avatarCore = root.NudgeTownAvatarCore;
  const imageLoader = root.NudgeTownImage;
  const atmosphereCore = root.NudgeTownAtmosphereCore;
  const atmosphere = root.NudgeTownAtmosphere?.create();
  const doc = root.document;
  if (!core || !gameCore || !routes || !avatarCore || !doc || doc.body?.dataset.page !== 'town') return;

  const MAP_W = 1672;
  const MAP_H = 941;
  const n = (x, y) => ({ x: Math.round(x * MAP_W), y: Math.round(y * MAP_H) });
  const r = (x, y, w, h) => ({ x: x * MAP_W, y: y * MAP_H, w: w * MAP_W, h: h * MAP_H });

  // Positions measured on assets/town/town_map.jpg (0-1 of width/height).
  // Names, descriptions and destinations come from town_routes.js.
  const GEOMETRY = {
    cabin: { rect: r(0.04, 0.37, 0.165, 0.18), door: n(0.165, 0.585), label: n(0.12, 0.35) },
    board: { rect: r(0.29, 0.405, 0.075, 0.12), door: n(0.327, 0.555), label: n(0.327, 0.39) },
    tower: { rect: r(0.42, 0.06, 0.055, 0.25), door: n(0.447, 0.345), label: n(0.447, 0.05) },
    family: { rect: r(0.045, 0.14, 0.245, 0.17), door: n(0.18, 0.345), label: n(0.17, 0.12) },
    guild: { rect: r(0.55, 0.11, 0.205, 0.22), door: n(0.648, 0.365), label: n(0.652, 0.09) },
    library: { rect: r(0.78, 0.34, 0.2, 0.2), door: n(0.875, 0.585), label: n(0.88, 0.31) },
    store: { rect: r(0.13, 0.63, 0.155, 0.16), door: n(0.205, 0.82), label: n(0.205, 0.6) },
    park: { rect: r(0.6, 0.62, 0.2, 0.15), door: n(0.6, 0.79), label: n(0.7, 0.58), game: true },
    observatory: { rect: r(0.845, 0.04, 0.14, 0.2), door: n(0.93, 0.28), label: n(0.915, 0.03) },
    garden: { rect: r(0.745, 0.72, 0.255, 0.28), door: n(0.88, 0.92), label: n(0.86, 0.7), minLevel: 10 },
    plaza: { rect: r(0.445, 0.475, 0.07, 0.09), door: n(0.48, 0.61), label: n(0.48, 0.44) },
  };
  const BUILDINGS = Object.keys(GEOMETRY).map(id => ({ id, ...routes.BUILDINGS[id], ...GEOMETRY[id] }));
  const byId = id => BUILDINGS.find(b => b.id === id) || null;
  // #200 H1: the market map sits inside a world twice as wide and tall
  // (town_world_core.js). Without that module the town keeps the old map.
  const worldCore = root.NudgeTownWorldCore || null;
  const worldView = root.NudgeTownWorld || null;
  const EXTENT = worldCore ? worldCore.WORLD : { x: 0, y: 0, w: MAP_W, h: MAP_H };
  const BOUNDS = worldCore ? worldCore.BOUNDS : { x: 10, y: 0.22 * MAP_H, w: MAP_W - 20, h: 0.76 * MAP_H };
  const WORLD_BLOCKERS = worldCore ? worldCore.BLOCKERS : [];
  const START = n(0.475, 0.66);
  const SPEED = 150;
  const RADIUS = 10;
  const REACH = 46;

  const TOUR = [
    { at: null, text: '歡迎來到 Nudge 夥伴小鎮！我是館長歐莉。用 WASD 或方向鍵走路，也可以直接點地面；走到建築旁按 F，或直接點建築就能進去。' },
    { at: 'board', text: '委託告示板寫著今天的下一步和任務。只要做一件小事，就是很好的開始。' },
    { at: 'cabin', text: '這是你的小屋，夥伴住在這裡，書桌也在裡面。坐下來專注，雲端確認後夥伴會有反應。' },
    { at: 'tower', text: '專注塔裡是自律房。大家各自開始自己的專注，坐在一起就不孤單。' },
    { at: 'family', text: '家庭庭院和團體會館是和家人、夥伴一起前進的地方。分享什麼，永遠由你自己決定。' },
    { at: 'store', text: '雜貨店賣角色和家具，只能用雲端帳本裡的自律幣購買。' },
    { at: 'plaza', text: '中間的噴泉廣場有郵箱、好友和隱私設定。找不到東西時，右上角的「☰」會列出所有地點。' },
    { at: 'garden', text: '星光花園在角色 10 級時開放，會隨你自己的真實行動長出花草。' },
    { at: null, text: '導覽結束！右上角的問號可以再看一次。祝你今天也穩穩前進。' },
  ];

  const SOURCE_LABELS = { cloud: '正式資料', mixed: '部分示範', demo: '示範資料', static: '說明頁' };
  const els = id => doc.getElementById(id);
  const canvas = els('townCanvas');
  let ctx = null;
  try { ctx = canvas.getContext ? canvas.getContext('2d') : null; } catch { ctx = null; }
  let reducedMotion = root.NudgeTownHud?.reducedMotion || root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const store = {
    get(key) { try { return root.localStorage.getItem(key); } catch { return null; } },
    set(key, value) { try { root.localStorage.setItem(key, value); } catch { /* private mode */ } },
  };

  const arrival = byId(routes.arrivalBuilding(root.location?.search));
  const startAt = arrival ? { ...arrival.door } : { ...START };
  const state = {
    player: { ...startAt },
    target: null,
    pendingBuilding: null,
    keys: new Set(),
    camera: { ...startAt },
    panel: null,
    panelReturnFocus: null,
    zoom: 1,
    level: 1,
    uid: null,
    receipts: [],
    tour: -1,
    near: null,
    face: 'south',
    faceIndex: 0,
    moving: false,
    walking: 0,
    toastUntil: 0,
    celebrateUntil: 0,
    sceneOpen: false,
    actorNear: null,
    actorDialog: false,
    lastActorId: null,
    emoteType: null,
    emoteUntil: 0,
    static: false,
    hovered: null,
  };

  const mapImage = new Image();
  imageLoader.load(mapImage, 'assets/town/town_map.jpg', () => enterStatic('小鎮地圖載入失敗'));
  const playerImage = new Image();
  imageLoader.load(playerImage, 'assets/avatar/characters/character_0.png');
  imageLoader.load(els('townAvatar'), 'assets/avatar/characters/character_0.png');
  const guideImage = doc.querySelector('.town-dialog-portrait');
  if (guideImage) imageLoader.load(guideImage, 'assets/town/guide.png');
  let walkImages = {};
  function loadWalkImages(faceIndex) {
    walkImages = {};
    for (const frame of ['a', 'p', 'b']) {
      const path = avatarCore.sidePath(faceIndex, frame);
      if (!path) return;
      const image = new Image();
      imageLoader.load(image, path);
      walkImages[frame] = image;
    }
  }
  loadWalkImages(0);
  // Character art has wide transparent margins; draw only the visible box.
  let playerCrop = null;
  playerImage.addEventListener('load', () => {
    try {
      const c = doc.createElement('canvas');
      c.width = playerImage.naturalWidth;
      c.height = playerImage.naturalHeight;
      const g = c.getContext('2d');
      g.drawImage(playerImage, 0, 0);
      const { data, width, height } = g.getImageData(0, 0, c.width, c.height);
      let minX = width, minY = height, maxX = 0, maxY = 0;
      for (let y = 0; y < height; y += 2) {
        for (let x = 0; x < width; x += 2) {
          if (data[(y * width + x) * 4 + 3] > 20) {
            if (x < minX) minX = x; if (x > maxX) maxX = x;
            if (y < minY) minY = y; if (y > maxY) maxY = y;
          }
        }
      }
      playerCrop = maxX > minX ? { x: minX, y: minY, w: maxX - minX + 2, h: maxY - minY + 2 } : null;
    } catch { playerCrop = null; }
  });

  // ---------- labels and directory ----------
  const labels = new Map();
  root.NudgeTownHud?.setBuildings(BUILDINGS);
  const actorButtons = new Map();
  if (atmosphere) {
    for (const actor of atmosphere.actors(0, true)) {
      const button = doc.createElement('button');
      button.type = 'button';
      button.className = 'town-actor';
      button.setAttribute('aria-label', `與${actor.name}交談`);
      const bubble = doc.createElement('span');
      bubble.textContent = '…';
      bubble.setAttribute('aria-hidden', 'true');
      button.appendChild(bubble);
      button.addEventListener('click', () => speakActor(actor));
      els('townActors').appendChild(button);
      actorButtons.set(actor.id, button);
    }
  }
  const directoryButtons = new Map();
  for (const b of BUILDINGS) {
    const el = doc.createElement('div');
    el.className = 'town-label';
    const title = doc.createElement('strong');
    title.textContent = b.name;
    el.append(title, doc.createElement('span'));
    els('townLabels').appendChild(el);
    labels.set(b.id, el);
    const li = doc.createElement('li');
    const button = doc.createElement('button');
    button.type = 'button';
    button.className = 'town-directory-building';
    button.addEventListener('click', () => {
      // Close the list first so the panel is on top; Esc returns to the ☰ button.
      // In static mode the list is the town, so it stays and focus returns here.
      if (!state.static) {
        els('townDirectory').classList.remove('is-open');
        els('townDirectoryToggle').setAttribute('aria-expanded', 'false');
        els('townDirectoryToggle').focus({ preventScroll: true });
      } else {
        button.focus({ preventScroll: true }); // Safari does not focus clicked buttons
      }
      openPanel(b);
    });
    button.addEventListener('focus', () => { state.hovered = b; });
    button.addEventListener('blur', () => { state.hovered = null; });
    li.appendChild(button);
    els('townDirectoryList').appendChild(li);
    directoryButtons.set(b.id, button);
  }
  for (const dest of routes.DESTINATIONS.filter(x => x.audience === 'tool')) {
    const li = doc.createElement('li');
    const link = doc.createElement('a');
    link.href = dest.href;
    link.textContent = `${dest.title}（${SOURCE_LABELS[dest.source]}）`;
    li.appendChild(link);
    els('townToolList').appendChild(li);
  }
  function refreshLabels() {
    for (const b of BUILDINGS) {
      const unlocked = core.isUnlocked(b, state.level);
      const el = labels.get(b.id);
      el.classList.toggle('is-locked', !unlocked);
      el.querySelector('span').textContent = unlocked ? b.desc : `Lv ${b.minLevel} 解鎖`;
      directoryButtons.get(b.id).textContent = `${b.name}：${unlocked ? b.desc : `角色 Lv ${b.minLevel} 開放`}`;
    }
    if (state.panel) renderPanel(state.panel);
  }
  function setDirectoryOpen(open, { focus = true } = {}) {
    const show = open || state.static;
    els('townDirectory').classList.toggle('is-open', show);
    els('townDirectoryToggle').setAttribute('aria-expanded', String(show));
    if (show && focus) els('townDirectoryList').querySelector('button, a')?.focus({ preventScroll: true });
  }

  /** Canvas or map art unavailable: keep the town usable as a plain list. */
  function enterStatic(reason) {
    if (state.static) return;
    state.static = true;
    doc.body.classList.add('town-static');
    state.tour = -1;
    els('townDialog').hidden = true;
    els('townPrompt').hidden = true;
    const note = els('townDirectoryNote');
    note.hidden = false;
    note.textContent = `${reason}，可以直接從下面的清單進入各建築。`;
    setDirectoryOpen(true, { focus: false });
  }
  els('townDirectoryToggle').addEventListener('click', () => {
    setDirectoryOpen(!els('townDirectory').classList.contains('is-open'));
  });
  els('townDirectoryClose').addEventListener('click', () => {
    setDirectoryOpen(false);
    els('townDirectoryToggle').focus({ preventScroll: true });
  });

  // ---------- view math ----------
  function baseFit() {
    return Math.max(canvas.clientHeight / (MAP_H * 0.62), canvas.clientWidth / MAP_W);
  }
  function scale() { return baseFit() * state.zoom; }
  /** Smallest zoom that still covers the screen, so no empty band shows. */
  function minZoom() {
    const fit = baseFit();
    if (!fit) return 1;
    return Math.min(1, Math.max(canvas.clientWidth / MAP_W, canvas.clientHeight / MAP_H) / fit);
  }
  function setZoom(z) { state.zoom = Math.min(1.8, Math.max(minZoom(), z)); }
  /** Phone start zoom: the map drawn at about 1.3x, so the player is ~58 px tall. */
  function phoneZoom() { const fit = baseFit(); return fit ? 1.3 / fit : 1; }
  function toScreen(p) {
    const s = scale();
    return { x: (p.x - state.camera.x) * s + canvas.clientWidth / 2, y: (p.y - state.camera.y) * s + canvas.clientHeight / 2 };
  }
  function toMap(x, y) {
    const s = scale();
    return { x: (x - canvas.clientWidth / 2) / s + state.camera.x, y: (y - canvas.clientHeight / 2) / s + state.camera.y };
  }
  function clampCamera(p) {
    const s = scale();
    const halfW = canvas.clientWidth / s / 2;
    const halfH = canvas.clientHeight / s / 2;
    const minX = EXTENT.x + halfW, maxX = EXTENT.x + EXTENT.w - halfW;
    const minY = EXTENT.y + halfH, maxY = EXTENT.y + EXTENT.h - halfH;
    return {
      x: Math.min(Math.max(p.x, minX), Math.max(minX, maxX)),
      y: Math.min(Math.max(p.y, minY), Math.max(minY, maxY)),
    };
  }

  let labelTop = 64;
  let zoomTouched = false;
  function resize() {
    if (!ctx) return;
    const dpr = Math.min(root.devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // #200 H1: desktop (wide) and phone (tall) compositions.
    const layout = worldCore?.layoutFor(canvas.clientWidth, canvas.clientHeight);
    if (layout) doc.body.dataset.townLayout = layout.name;
    // Phones start close enough that people read at game size (the camera
    // follows the player), like the desktop view does.
    if (!zoomTouched) setZoom(canvas.clientWidth < 560 ? phoneZoom() : 1);
    else setZoom(state.zoom);
    // Keep building signs below the top bar.
    const bar = doc.querySelector('.town-hud-identity')?.getBoundingClientRect?.();
    labelTop = bar ? Math.max(64, bar.bottom + 30) : 64;
  }

  // ---------- interaction ----------
  function toast(text, ms = 3200) {
    const el = els('townToast');
    el.textContent = text;
    el.hidden = false;
    state.toastUntil = performance.now() + ms;
  }

  function enter(b) {
    if (b) openPanel(b);
  }

  // ---------- building panel ----------
  // Every building opens the same panel: its destinations from the route
  // table, each marked open / sign in first / locked / under construction.
  function viewer() { return { signedIn: Boolean(state.uid), level: state.level }; }

  function openPanel(b) {
    if (!state.panel) state.panelReturnFocus = doc.activeElement;
    state.panel = b;
    state.keys.clear();
    state.target = null;
    state.pendingBuilding = null;
    renderPanel(b);
    const door = toScreen(b.door);
    const canvasRect = canvas.getBoundingClientRect();
    root.NudgeTownWindow?.setDoor(b.id, { x: canvasRect.left + door.x, y: canvasRect.top + door.y });
    els('townPanel').hidden = false;
    const first = els('townPanel').querySelector('.town-panel-list a, .town-panel-list button') || els('townPanelClose');
    first.focus({ preventScroll: true });
  }

  function closePanel() {
    if (!state.panel) return;
    state.panel = null;
    els('townPanel').hidden = true;
    const back = state.panelReturnFocus;
    state.panelReturnFocus = null;
    if (back && doc.contains(back) && typeof back.focus === 'function') back.focus({ preventScroll: true });
  }

  function renderPanel(b) {
    els('townPanelTitle').textContent = b.name;
    const locked = !core.isUnlocked(b, state.level);
    els('townPanelDesc').textContent = locked
      ? `${b.name}要角色 Lv ${b.minLevel} 才會開放（目前 Lv ${state.level}）。升級只來自雲端確認的真實行動。`
      : b.desc;
    const list = els('townPanelList');
    list.textContent = '';
    for (const dest of routes.destinationsFor(b.id, { includePlanned: true })) {
      list.appendChild(panelEntry(dest));
    }
    // Interior art and object spots, when the page loaded town_hall_view.js.
    root.NudgeTownHallView?.decorate(b, els('townPanel'), list, locked);
  }

  function panelEntry(dest) {
    const li = doc.createElement('li');
    li.dataset.dest = dest.id;
    const entry = routes.entryState(dest, viewer());
    let control;
    const opener = dest.scene ? routes.sceneOpener(dest.scene) : null;
    if (dest.scene && entry.kind === 'open' && !opener) {
      entry.kind = 'planned';
      entry.reason = '場景暫時無法載入，請重新整理';
    }
    if (dest.id === 'break-game' && entry.kind === 'open') {
      control = doc.createElement('button');
      control.type = 'button';
      control.addEventListener('click', () => { closePanel(); openGame(); });
    } else if (opener && entry.kind === 'open') {
      control = doc.createElement('button');
      control.type = 'button';
      control.addEventListener('click', () => {
        closePanel();
        opener({ returnFocus: els('townDirectoryToggle') });
      });
    } else if (entry.kind === 'open' || entry.kind === 'login') {
      control = doc.createElement('a');
      control.href = entry.href;
      if (entry.kind === 'login') {
        control.addEventListener('click', () => {
          store.set('nudgePostLoginRedirect', dest.href.split('#')[0].split('?')[0]);
        });
      }
    } else {
      control = doc.createElement('span');
      control.setAttribute('aria-disabled', 'true');
    }
    control.className = `town-panel-entry is-${entry.kind}`;
    const title = doc.createElement('strong');
    title.textContent = entry.kind === 'login' ? `${dest.title}（先登入）` : dest.title;
    const note = doc.createElement('small');
    const source = dest.source === 'cloud' ? '' : `・${SOURCE_LABELS[dest.source]}`;
    note.textContent = `${entry.reason || (entry.kind === 'open' ? '進入' : '')}${source}`;
    control.append(title, note);
    li.appendChild(control);
    return li;
  }

  els('townPanelClose').addEventListener('click', closePanel);

  function buildingAt(p) {
    return BUILDINGS.find(b => p.x >= b.rect.x && p.x <= b.rect.x + b.rect.w && p.y >= b.rect.y && p.y <= b.rect.y + b.rect.h) || null;
  }

  canvas.addEventListener('pointermove', event => {
    const rect=canvas.getBoundingClientRect();
    state.hovered=buildingAt(toMap(event.clientX-rect.left,event.clientY-rect.top));
  });
  canvas.addEventListener('pointerleave', () => { state.hovered=null; });

  let longPressTimer = null;
  const clearLongPress = () => { if (longPressTimer) root.clearTimeout(longPressTimer); longPressTimer = null; };
  canvas.addEventListener('pointerup', clearLongPress);
  canvas.addEventListener('pointercancel', clearLongPress);
  canvas.addEventListener('pointerdown', event => {
    if (state.tour >= 0 || state.panel || state.sceneOpen || state.actorDialog ||
      !els('townSettings').hidden || !els('townEmoteWheel').hidden || !els('townGame').hidden) return;
    const rect = canvas.getBoundingClientRect();
    const p = toMap(event.clientX - rect.left, event.clientY - rect.top);
    if (Math.hypot(p.x - state.player.x, p.y - state.player.y) < 26) {
      clearLongPress();
      longPressTimer = root.setTimeout(() => root.NudgeTownHud?.toggleEmote(true), 500);
      return;
    }
    const tappedActor = atmosphere?.actors(performance.now(), reducedMotion).find(actor =>
      Math.hypot(p.x - actor.x * MAP_W, p.y - actor.y * MAP_H) < 28);
    if (tappedActor) { speakActor(tappedActor); return; }
    const b = buildingAt(p);
    if (b && reducedMotion) {
      // No walking animation: arrive at the door and open the panel at once.
      state.player = { ...b.door };
      enter(b);
    } else if (b) {
      state.target = { ...b.door };
      state.pendingBuilding = b;
      toast(`走向${b.name}…`, 1600);
    } else {
      state.target = p;
      state.pendingBuilding = null;
    }
  });

  doc.addEventListener('keydown', event => {
    if (event.defaultPrevented) return;
    if (event.target?.closest?.('input, textarea')) return;
    const key = event.key.toLowerCase();
    if (!els('townSettings').hidden || !els('townEmoteWheel').hidden) return;
    if (state.static && !state.panel) return;
    if (state.tour >= 0) {
      if (key === ' ' || key === 'enter') { event.preventDefault(); nextTour(); }
      if (key === 'escape') endTour();
      return;
    }
    if (!els('townGame').hidden) {
      if (key === 'escape' || key === 'p') { event.preventDefault(); toggleGamePause(); }
      else if (['a', 'd', 'arrowleft', 'arrowright'].includes(key)) {
        event.preventDefault();
        if (game.running) state.keys.add(key);
      }
      return;
    }
    if (state.sceneOpen) return;
    if (state.actorDialog) {
      if (key === 'escape' || key === 'enter') { event.preventDefault(); closeActorDialog(); }
      return;
    }
    if (state.panel) {
      if (key === 'escape') { event.preventDefault(); closePanel(); }
      return;
    }
    if (key === 'escape' && els('townDirectory').classList.contains('is-open')) {
      setDirectoryOpen(false);
      els('townDirectoryToggle').focus({ preventScroll: true });
      return;
    }
    if (event.target?.closest?.('#townDirectory')) return;
    if (key === 'e' && !state.sceneOpen && !state.panel) {
      event.preventDefault(); root.NudgeTownHud?.toggleEmote(true); return;
    }
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
      event.preventDefault();
      state.keys.add(key);
      state.target = null;
      state.pendingBuilding = null;
    }
    if (!els('townGame').hidden) return;
    const onMap = !event.target || event.target === doc.body || event.target === canvas;
    if ((key === 'f' || (key === 'enter' && onMap)) && state.actorNear) speakActor(state.actorNear);
    else if (state.near && (key === 'f' || (key === 'enter' && onMap))) enter(state.near);
  });
  doc.addEventListener('keyup', event => state.keys.delete(event.key.toLowerCase()));
  root.addEventListener('blur', () => { state.keys.clear(); if (game.running) toggleGamePause(); });
  doc.addEventListener('visibilitychange', () => {
    if (doc.hidden && game.running) toggleGamePause();
    if (!doc.hidden && ctx && !state.static) { last = performance.now(); root.requestAnimationFrame(frame); }
  });
  doc.addEventListener('nudge-town-preference', event => {
    reducedMotion = Boolean(event.detail?.reducedMotion);
  });
  doc.addEventListener('nudge-town-travel', event => {
    const building = byId(event.detail?.buildingId);
    if (!building || state.static || state.sceneOpen || state.panel) return;
    state.keys.clear(); state.target = { ...building.door }; state.pendingBuilding = null;
    toast(`走向${building.name}門口…`, 1600);
  });
  doc.addEventListener('nudge-town-emote', event => {
    if (!['wave', 'cheer', 'sit', 'sleep', 'heart', 'study'].includes(event.detail?.type)) return;
    state.emoteType = event.detail.type;
    state.emoteUntil = performance.now() + 4000;
    state.keys.clear(); state.target = null;
    toast({ wave: '打招呼', cheer: '歡呼', sit: '坐下', sleep: '休息一下', heart: '比愛心', study: '認真讀書' }[state.emoteType], 1200);
  });

  els('townPromptEnter').addEventListener('click', () => {
    if (state.actorNear) speakActor(state.actorNear);
    else if (state.near) enter(state.near);
  });

  let actorTyping=null;
  function speakActor(actor) {
    if (state.static || state.panel || state.sceneOpen || state.tour >= 0) return;
    if (actor.id === 'owl') { startTour(); return; }
    state.actorDialog = true;
    state.lastActorId = actor.id;
    state.keys.clear(); state.target = null;
    els('townNpcName').textContent = actor.name;
    // #200 H4: quest NPCs speak about their quest step and the camera pushes in.
    const questLine=root.NudgeTownQuests?.lineFor(actor)||null;
    if(questLine&&state.questZoom==null){state.questZoom=state.zoom;setZoom(state.zoom+0.35);}
    const line=questLine||atmosphere.line(actor),target=els('townNpcLine');
    if(actorTyping)root.cancelAnimationFrame(actorTyping);
    target.setAttribute('aria-label',line);target.setAttribute('aria-live','off');
    const start=performance.now();
    const type=now=>{if(doc.hidden){actorTyping=null;target.textContent=line;return;}const count=reducedMotion?line.length:Math.floor((now-start)/35);target.textContent=line.slice(0,count);if(count<line.length)actorTyping=root.requestAnimationFrame(type);else actorTyping=null;};
    type(start);
    els('townNpcDialog').hidden = false;
    els('townNpcClose').focus({ preventScroll: true });
  }
  function closeActorDialog() {
    if (!state.actorDialog) return;
    state.actorDialog = false;
    if(actorTyping)root.cancelAnimationFrame(actorTyping);actorTyping=null;
    els('townNpcDialog').hidden = true;
    if (state.questZoom != null) { setZoom(state.questZoom); state.questZoom = null; }
    const returnButton=actorButtons.get(state.lastActorId);
    if(returnButton){returnButton.hidden=false;returnButton.focus({preventScroll:true});}
  }
  els('townNpcClose').addEventListener('click', closeActorDialog);
  els('townZoomIn').addEventListener('click', () => { zoomTouched = true; setZoom(state.zoom + 0.2); });
  els('townZoomOut').addEventListener('click', () => { zoomTouched = true; setZoom(state.zoom - 0.2); });
  els('townHelp').addEventListener('click', startTour);

  // ---------- guided tour ----------
  function showTourStep() {
    const step = TOUR[state.tour];
    els('townDialog').hidden = false;
    if (els('townDialogText').textContent !== step.text) els('townDialogText').textContent = step.text;
    const count = `${state.tour + 1} / ${TOUR.length}`;
    if (els('townDialogStep').textContent !== count) els('townDialogStep').textContent = count;
    els('townDialogNext').focus({ preventScroll: true });
  }
  function startTour() { if (state.static) return; doc.documentElement?.classList.remove('town-tour-done'); state.tour = 0; state.keys.clear(); state.target = null; showTourStep(); }
  function nextTour() { if (state.tour + 1 >= TOUR.length) endTour(); else { state.tour += 1; showTourStep(); } }
  function endTour() {
    state.tour = -1;
    els('townDialog').hidden = true;
    doc.documentElement?.classList.add('town-tour-done');
    store.set('nudge_town_tour_done', '1');
  }
  els('townDialogNext').addEventListener('click', nextTour);
  els('townDialogSkip').addEventListener('click', endTour);

  // ---------- break tickets ----------
  function usedKey() { return `nudge_town_used_tickets_${state.uid || 'guest'}`; }
  function usedTickets() { try { return JSON.parse(store.get(usedKey()) || '[]'); } catch { return []; } }
  function tickets() { return core.breakTickets(state.receipts, Date.now(), usedTickets()); }
  function refreshTicket() {
    const list = tickets();
    const el = els('townTicket');
    el.hidden = list.length === 0;
    el.textContent = list.length ? `休息券 ×${list.length}（${list[0].minutes} 分鐘）` : '';
  }

  // ---------- catch-the-stars break game ----------
  const game = { running: false, paused: false, end: 0, started: 0, pausedTotal: 0,
    pauseStarted: 0, score: 0, combo: 0, x: 0.5, stars: [], clouds: [], last: 0,
    lastHudSecond: -1, lastHudScore: -1, lastHudCombo: -1, ticket: null };
  const gameCanvas = els('townGameCanvas');
  let gctx = null;
  try { gctx = gameCanvas.getContext ? gameCanvas.getContext('2d') : null; } catch { gctx = null; }
  function resizeGameCanvas() {
    if (!gctx) return;
    const dpr = Math.min(root.devicePixelRatio || 1, 2);
    gameCanvas.width = Math.round(gameCanvas.clientWidth * dpr);
    gameCanvas.height = Math.round(gameCanvas.clientHeight * dpr);
    gctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  root.addEventListener('resize', () => { if (!els('townGame').hidden) resizeGameCanvas(); });
  function openGame() {
    if (!state.uid) { toast('登入後完成一次專注，就能拿到休息券。'); return; }
    if (!gctx) { toast('這個瀏覽器無法顯示小遊戲。'); return; }
    const list = tickets();
    if (!list.length) { toast('還沒有休息券。完成一次 25 分鐘以上、由雲端確認的專注，就能來玩。'); return; }
    game.ticket = list[0];
    store.set(usedKey(), JSON.stringify([...usedTickets(), game.ticket.receiptId].slice(-20)));
    refreshTicket();
    els('townGame').hidden = false;
    resizeGameCanvas();
    const now = performance.now();
    Object.assign(game, { running: true, paused: false, end: now + game.ticket.minutes * 60000,
      started: now, pausedTotal: 0, pauseStarted: 0, score: 0, combo: 0, x: 0.5,
      stars: [], clouds: [], last: now, lastHudSecond: -1, lastHudScore: -1, lastHudCombo: -1 });
    els('townGamePause').textContent = '暫停 Esc';
    els('townGamePause').setAttribute('aria-pressed', 'false');
    els('townGameCombo').textContent = '連續 0';
    els('townGameHint').textContent = '左右鍵、A/D、滑鼠或手指拖曳移動。連續接到五顆星會有加分，Esc 可暫停。遊戲分數不換自律幣或經驗值。';
    els('townGamePause').focus({ preventScroll: true });
  }
  function toggleGamePause() {
    if (els('townGame').hidden) return;
    const now = performance.now();
    if (game.running) {
      game.running = false;
      game.paused = true;
      game.pauseStarted = now;
      state.keys.clear();
      els('townGamePause').textContent = '繼續 Esc';
      els('townGamePause').setAttribute('aria-pressed', 'true');
      els('townGameHint').textContent = '已暫停。按 Esc 或「繼續」再回到遊戲。';
    } else if (game.paused) {
      game.end = gameCore.resumeDeadline(game.end, game.pauseStarted, now);
      game.pausedTotal += Math.max(0, now - game.pauseStarted);
      game.last = now;
      game.running = true;
      game.paused = false;
      els('townGamePause').textContent = '暫停 Esc';
      els('townGamePause').setAttribute('aria-pressed', 'false');
      els('townGameHint').textContent = '左右鍵、A/D、滑鼠或手指拖曳移動。連續接到五顆星會有加分，Esc 可暫停。遊戲分數不換自律幣或經驗值。';
    }
  }
  function closeGame() {
    if (!game.running && els('townGame').hidden) return;
    game.running = false;
    game.paused = false;
    els('townGame').hidden = true;
    const best = Number(store.get(`nudge_town_best_${state.uid}`) || 0);
    if (game.score > best) store.set(`nudge_town_best_${state.uid}`, String(game.score));
    toast(`休息結束！這次得到 ${game.score} 分。回到下一個委託吧。`, 4500);
  }
  els('townGamePause').addEventListener('click', toggleGamePause);
  els('townGameClose').addEventListener('click', closeGame);
  function moveGamePointer(event) {
    if (!game.running) return;
    const rect = gameCanvas.getBoundingClientRect();
    game.x = Math.min(0.95, Math.max(0.05, (event.clientX - rect.left) / rect.width));
  }
  gameCanvas.addEventListener('pointerdown', event => {
    event.preventDefault();
    gameCanvas.setPointerCapture?.(event.pointerId);
    moveGamePointer(event);
  });
  gameCanvas.addEventListener('pointermove', moveGamePointer);
  function tickGame(now) {
    const dt = Math.min(0.05, (now - game.last) / 1000);
    game.last = now;
    const w = gameCanvas.clientWidth;
    const h = gameCanvas.clientHeight;
    if (state.keys.has('arrowleft') || state.keys.has('a')) game.x = Math.max(0.05, game.x - dt * 0.9);
    if (state.keys.has('arrowright') || state.keys.has('d')) game.x = Math.min(0.95, game.x + dt * 0.9);
    const elapsed = (now - game.started - game.pausedTotal) / 1000;
    const rates = gameCore.spawnRates(elapsed);
    if (Math.random() < dt * rates.stars) game.stars.push({ x: Math.random(), y: -0.05, v: 0.25 + Math.random() * 0.2 });
    if (Math.random() < dt * rates.clouds) game.clouds.push({ x: Math.random(), y: -0.05, v: 0.2 + Math.random() * 0.15 });
    const catchY = 0.86;
    for (const s of game.stars) s.y += s.v * dt;
    for (const c of game.clouds) c.y += c.v * dt;
    game.stars = game.stars.filter(s => {
      if (s.y > catchY - 0.04 && s.y < catchY + 0.04 && Math.abs(s.x - game.x) < 0.08) {
        const result = gameCore.catchObject(game.score, game.combo, 'star');
        game.score = result.score; game.combo = result.combo;
        if (result.bonus) els('townGameHint').textContent = '五連星！多得 1 分。繼續保持節奏。';
        return false;
      }
      return s.y < 1.05;
    });
    game.clouds = game.clouds.filter(c => {
      if (c.y > catchY - 0.04 && c.y < catchY + 0.04 && Math.abs(c.x - game.x) < 0.09) {
        const result = gameCore.catchObject(game.score, game.combo, 'cloud');
        game.score = result.score; game.combo = result.combo;
        return false;
      }
      return c.y < 1.05;
    });
    gctx.clearRect(0, 0, w, h);
    gctx.font = `${Math.round(w * 0.06)}px sans-serif`;
    gctx.textAlign = 'center';
    gctx.fillStyle = '#ffcf5a';
    for (const s of game.stars) gctx.fillText('★', s.x * w, s.y * h);
    gctx.fillStyle = '#cfc6e8';
    for (const c of game.clouds) gctx.fillText('☁', c.x * w, c.y * h);
    const size = h * 0.16;
    if (playerImage.complete) {
      const crop = playerCrop || { x: 0, y: 0, w: playerImage.naturalWidth, h: playerImage.naturalHeight };
      const cw = size * crop.w / crop.h;
      gctx.drawImage(playerImage, crop.x, crop.y, crop.w, crop.h, game.x * w - cw / 2, catchY * h - size * 0.7, cw, size);
    }
    const left = Math.max(0, game.end - now);
    const second = Math.ceil(left / 1000);
    if (game.score !== game.lastHudScore || game.combo !== game.lastHudCombo || second !== game.lastHudSecond) {
      els('townGameScore').textContent = `${game.score} 分`;
      els('townGameCombo').textContent = `連續 ${game.combo}`;
      els('townGameTime').textContent = `${Math.floor(second / 60)}:${String(second % 60).padStart(2, '0')}`;
      game.lastHudSecond = second; game.lastHudScore = game.score; game.lastHudCombo = game.combo;
    }
    if (left <= 0) closeGame();
  }

  // ---------- main loop ----------
  function moveDirection() {
    let x = 0; let y = 0;
    if (state.keys.has('a') || state.keys.has('arrowleft')) x -= 1;
    if (state.keys.has('d') || state.keys.has('arrowright')) x += 1;
    if (state.keys.has('w') || state.keys.has('arrowup')) y -= 1;
    if (state.keys.has('s') || state.keys.has('arrowdown')) y += 1;
    if (x || y) { const len = Math.hypot(x, y); return { x: x / len, y: y / len }; }
    if (state.target) {
      const dir = core.directionTo(state.player, state.target, 4);
      if (dir) return dir;
      state.target = null;
      if (state.pendingBuilding) { const b = state.pendingBuilding; state.pendingBuilding = null; enter(b); }
    }
    return null;
  }

  let last = performance.now();
  function frame(now) {
    if (state.static || !ctx) return;
    if (doc.hidden) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!els('townGame').hidden) { if (game.running) tickGame(now); root.requestAnimationFrame(frame); return; }

    // The plaza fountain sits on the central crossroads: it is a tap target,
    // not a wall, or walking to the tower would stall against it.
    const blockers = BUILDINGS.filter(b => b.id !== 'plaza').map(b => b.rect).concat(WORLD_BLOCKERS);
    const dir = state.tour < 0 && !state.panel && !state.sceneOpen && !state.actorDialog &&
      els('townSettings').hidden && els('townEmoteWheel').hidden ? moveDirection() : null;
    if (dir) {
      const before = state.player;
      state.player = core.step(state.player, dir, dt, SPEED, blockers, BOUNDS, RADIUS);
      const dx = state.player.x - before.x;
      const dy = state.player.y - before.y;
      state.moving = Math.hypot(dx, dy) > 0.01;
      if (state.moving) {
        state.emoteType = null;
        state.face = avatarCore.facing(dx, dy, state.face);
        state.walking += dt;
      } else {
        state.walking = 0;
      }
      if (state.target && Math.hypot(state.player.x - before.x, state.player.y - before.y) < 0.01) {
        state.target = null; // stuck against a wall
        if (state.pendingBuilding) { const b = state.pendingBuilding; state.pendingBuilding = null; enter(b); }
      }
    } else {
      state.moving = false;
      state.walking = 0;
    }

    const tourStep = state.tour >= 0 ? TOUR[state.tour] : null;
    const focus = tourStep?.at ? BUILDINGS.find(b => b.id === tourStep.at).door : state.player;
    const goal = clampCamera(focus);
    const ease = reducedMotion ? 1 : Math.min(1, dt * 4);
    state.camera = { x: state.camera.x + (goal.x - state.camera.x) * ease, y: state.camera.y + (goal.y - state.camera.y) * ease };

    state.near = state.tour < 0 ? core.nearestDoor(state.player, BUILDINGS, REACH) : null;
    if (state.tour < 0) {
      const prefetchDoor = core.nearestDoor(state.player, BUILDINGS, 96);
      if (prefetchDoor) root.NudgeTownWindow?.nearDoor(prefetchDoor.id);
    }
    const actors = atmosphere?.actors(now, reducedMotion) || [];
    state.actorNear = actors.reduce((closest, actor) => {
      const distance = Math.hypot(state.player.x - actor.x * MAP_W, state.player.y - actor.y * MAP_H);
      return distance < 54 && (!closest || distance < closest.distance) ? { ...actor, distance } : closest;
    }, null);
    const prompt = els('townPrompt');
    prompt.hidden = (!state.near && !state.actorNear) || Boolean(state.panel) || state.sceneOpen || state.actorDialog ||
      !els('townSettings').hidden || !els('townEmoteWheel').hidden || els('townDirectory').classList.contains('is-open');
    if (state.actorNear) {
      els('townPromptText').textContent = `按 F 與${state.actorNear.name}交談`;
      els('townPromptEnter').textContent = '交談';
    } else if (state.near) {
      els('townPromptEnter').textContent = '進入';
      els('townPromptText').textContent = core.isUnlocked(state.near, state.level)
        ? `按 F 進入${state.near.name}` : `${state.near.name}：Lv ${state.near.minLevel} 開放`;
    }

    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const s = scale();
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#1b1530';
    ctx.fillRect(0, 0, w, h);
    const view = worldView ? worldFrame(w, h, s, now) : null;
    if (view) worldView.drawBehind(ctx, view, now);
    if (mapImage.complete) {
      const origin = toScreen({ x: 0, y: 0 });
      ctx.save();
      if(['cloudy','rain'].includes(atmosphere?.weather?.().kind))ctx.filter='saturate(.35)';
      ctx.drawImage(mapImage, origin.x, origin.y, MAP_W * s, MAP_H * s);
      ctx.restore();
    }
    if(state.hovered && !reducedMotion && mapImage.complete && mapImage.naturalWidth){
      const b=state.hovered,origin=toScreen({x:b.rect.x,y:b.rect.y}),bw=b.rect.w*s,bh=b.rect.h*s;
      ctx.drawImage(mapImage,b.rect.x,b.rect.y,b.rect.w,b.rect.h,origin.x-bw*.015,origin.y-bh*.03,bw*1.03,bh*1.03);
      const door=toScreen(b.door);ctx.save();ctx.fillStyle=getComputedStyle(doc.documentElement).getPropertyValue('--w-gold');ctx.globalAlpha=.5;
      ctx.fillRect(Math.round(door.x-5*s),Math.round(door.y-20*s),10*s,18*s);ctx.restore();
    }
    const mid = view ? worldView.drawMid(ctx, view, now) : null;
    atmosphere?.draw(ctx, { buildings: BUILDINGS, speakingActorId: state.actorDialog?state.lastActorId:null, width: w, height: h, mapW: MAP_W, mapH: MAP_H,
      toScreen, scale: s, reducedMotion, hidden: doc.hidden }, now);
    // Friends who share their walk appear here (town_crowd.js, optional).
    root.NudgeTownCrowd?.draw(ctx, { toScreen, scale: s, mapW: MAP_W, mapH: MAP_H, reducedMotion, self: state.player });
    root.NudgeTownCrowd?.report({ x: state.player.x / MAP_W, y: state.player.y / MAP_H, facing: state.face, emote: state.emoteType });
    // #200 H3: festival decorations and town-goal fireworks (town_festival.js, optional).
    root.NudgeTownFestival?.draw(ctx, { toScreen, scale: s, width: w, height: h, mapW: MAP_W, mapH: MAP_H, reducedMotion }, now);
    if (playerImage.complete && playerImage.naturalWidth) {
      const p = toScreen(state.player);
      const pose = avatarCore.pose(state.faceIndex, state.face, state.moving, state.walking);
      const sideImage = pose.kind === 'side' ? walkImages[pose.frame] : null;
      const image = sideImage?.complete && sideImage.naturalWidth ? sideImage : playerImage;
      const crop = image === playerImage
        ? (playerCrop || { x: 0, y: 0, w: playerImage.naturalWidth, h: playerImage.naturalHeight })
        : { x: 0, y: 0, w: image.naturalWidth, h: image.naturalHeight };
      const ph = 44 * s;
      const pw = ph * crop.w / crop.h;
      const celebrating = state.celebrateUntil > now;
      const bob = reducedMotion ? 0 : celebrating
        ? Math.abs(Math.sin(now / 120)) * 12 * s
        : Math.abs(Math.sin(state.walking * 10)) * 3 * s;
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, pw * 0.35, ph * 0.07, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(p.x, p.y - bob);
      if (pose.flip) ctx.scale(-1, 1);
      ctx.drawImage(image, crop.x, crop.y, crop.w, crop.h, -pw / 2, -ph, pw, ph);
      ctx.restore();
      if (state.emoteType && now < state.emoteUntil) {
        // #200 H2: pixel-animated emote, emoji only as a fallback.
        if (!root.NudgeTownPixelEmotes?.draw(ctx, state.emoteType, p.x, p.y - ph - 7 * s, 22 * s, now, reducedMotion)) {
          const icon = { wave: '👋', cheer: '✨', sit: '🪑', sleep: '💤', heart: '💗', study: '📖' }[state.emoteType];
          ctx.font = `${Math.max(18, Math.round(20 * s))}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText(icon, p.x, p.y - ph - 7 * s);
        }
      } else if (now >= state.emoteUntil) state.emoteType = null;
    }
    if (view) worldView.drawFront(ctx, view, mid, now);
    root.NudgeTownHud?.setPlayer(state.player, now);
    // Signs never pile up: the building nearest the player keeps its sign and
    // any sign that would overlap one already placed is hidden this frame.
    const placed = [];
    const order = BUILDINGS.map(b => ({ b, d: Math.hypot(b.door.x - state.player.x, b.door.y - state.player.y) }))
      .sort((a, c) => (a.b === state.near ? -1 : c.b === state.near ? 1 : a.d - c.d));
    for (const { b } of order) {
      const p = toScreen(b.label);
      const el = labels.get(b.id);
      const x = p.x, y = Math.max(labelTop, p.y);
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      el.classList.toggle('is-near', state.near === b);
      el.classList.toggle('is-hovered', state.hovered === b);
      const lw = el.offsetWidth || 80, lh = el.offsetHeight || 24;
      const box = { l: x - lw / 2 - 4, r: x + lw / 2 + 4, t: y - lh - 2, b: y + 2 };
      const off = box.r < 0 || box.l > w || box.b < 0 || box.t > h;
      const clash = placed.some(o => box.l < o.r && box.r > o.l && box.t < o.b && box.b > o.t);
      el.style.visibility = clash && state.near !== b ? 'hidden' : '';
      if (!clash && !off) placed.push(box);
    }
    for (const actor of actors) {
      const p = toScreen({ x: actor.x * MAP_W, y: actor.y * MAP_H });
      const button = actorButtons.get(actor.id);
      button.style.left = `${p.x}px`;
      button.style.top = `${p.y - 5 * s}px`;
      button.classList.toggle('is-near', state.actorNear?.id === actor.id);
      button.hidden = Boolean(state.panel) || state.sceneOpen || state.actorDialog || state.tour >= 0 || !els('townGame').hidden;
    }
    if (state.toastUntil && now > state.toastUntil) { els('townToast').hidden = true; state.toastUntil = 0; }
    root.requestAnimationFrame(frame);
  }

  // ---------- living world (#200 H1) ----------
  // Clock-derived light is recomputed at most once a minute; the rest of the
  // view is per frame.
  let worldClock = null;
  function worldFrame(w, h, s, now) {
    if (!worldClock || now - worldClock.at > 60000 || now < worldClock.at) {
      const date = new Date();
      const phase = atmosphereCore?.phaseAt(date) || { name: 'day', from: 'day', blend: 1 };
      const parts = atmosphereCore?.taipeiParts(date) || { hour: date.getHours(), minute: date.getMinutes() };
      const startMinute = { dawn: 300, day: 420, dusk: 1020, night: 1140 }[phase.name] ?? 0;
      const minuteOfDay = parts.hour * 60 + parts.minute;
      worldClock = {
        at: now,
        light: worldCore.lighting(phase.name, phase.from, phase.blend),
        phase: phase.name === 'dawn' ? 'morning' : phase.name,
        minutesIntoPhase: (minuteOfDay - startMinute + 1440) % 1440,
        hour: parts.hour,
        dayKey: `${parts.year}-${parts.month}-${parts.day}`,
        weather: atmosphere?.weather?.().kind || 'clear',
      };
    }
    return { ...worldClock, toScreen, scale: s, width: w, height: h, camera: state.camera,
      reducedMotion, buildings: BUILDINGS, player: state.player };
  }

  // ---------- clock ----------
  function tickClock() {
    const date = new Date();
    const { hour, minute } = atmosphereCore?.taipeiParts(date) ||
      { hour: date.getHours(), minute: date.getMinutes() };
    els('townClock').textContent = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  }

  // ---------- account data (read-only) ----------
  function applyUser(user, data, confirmed = false) {
    state.uid = user?.uid || null;
    state.level = Math.max(1, Number(data?.avatarLevel) || 1);
    const face = Number(data?.avatarProfile?.faceShapeIndex);
    const faceIndex = Number.isInteger(face) && face >= 0 ? face : 0;
    const sprite = `assets/avatar/characters/character_${faceIndex}.png`;
    if (!playerImage.src.endsWith(sprite) && !playerImage.src.endsWith(imageLoader.preferred(sprite)))
      imageLoader.load(playerImage, sprite);
    if (state.faceIndex !== faceIndex) {
      state.faceIndex = faceIndex;
      loadWalkImages(faceIndex);
    }
    if (!els('townAvatar').src.endsWith(sprite) && !els('townAvatar').src.endsWith(imageLoader.preferred(sprite)))
      imageLoader.load(els('townAvatar'), sprite);
    els('townName').textContent = user ? (data?.nickname || '自律夥伴') : '訪客';
    // Guests see no level, XP or sync status: there is no account data to show.
    els('townLevel').textContent = user ? (data ? `Lv ${state.level}` : '雲端同步中') : '自由探索中';
    root.NudgeTownHud?.updateUser(user, data, confirmed);
    refreshLabels();
    refreshTicket();
  }
  function connect() {
    const fb = root.firebase;
    if (!fb?.apps?.length) return;
    let unsubUser = null;
    let unsubReceipts = null;
    fb.auth().onAuthStateChanged(user => {
      unsubUser?.();
      unsubReceipts?.();
      let confirmedData = null;
      state.receipts = [];
      applyUser(user, null);
      if (!user) return;
      unsubUser = fb.firestore().collection('users').doc(user.uid)
        .onSnapshot({ includeMetadataChanges: true }, snap => {
          if (!snap.metadata.fromCache && !snap.metadata.hasPendingWrites)
            confirmedData = snap.exists ? snap.data() : null;
          applyUser(user, confirmedData, Boolean(confirmedData));
        }, () => {});
      unsubReceipts = fb.firestore().collection('activity_receipts')
        .where('actorUserId', '==', user.uid).orderBy('verifiedAt', 'desc').limit(90)
        .onSnapshot({ includeMetadataChanges: true }, snap => {
          if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
          const receipts = snap.docs.map(d => ({ receiptId: d.id, ...d.data() }));
          state.receipts = receipts.slice(0, 10)
            .filter(d => root.NudgeConfirmedActivityFeedback?.parse(d.receiptId, d, user.uid));
          root.NudgeTownHud?.updateReceipts(receipts, true, snap.size === 90);
          root.NudgeTownQuests?.update(receipts); // #200 H4 villager quests (read-only)
          refreshTicket();
        }, () => {});
    });
  }

  // Scenes announce a Cloud-confirmed result; the companion hops near the cabin.
  doc.addEventListener('nudge-town-celebrate', event => {
    state.celebrateUntil = reducedMotion ? 0 : performance.now() + 2600;
    if (event.detail?.message) toast(event.detail.message, 4200);
  });
  // A scene can block walking while it is open (keys go to the scene instead).
  doc.addEventListener('nudge-town-scene', event => {
    state.sceneOpen = Boolean(event.detail?.open);
    state.keys.clear();
    state.target = null;
  });

  root.addEventListener('resize', resize);
  // Phone toolbars that slide away change the canvas size without a window
  // resize; redraw at the new size so nothing is stretched.
  if (root.ResizeObserver) new root.ResizeObserver(() => resize()).observe(canvas);
  doc.addEventListener('firebase-ready', connect);
  if (!ctx) enterStatic('這個瀏覽器無法顯示小鎮地圖');
  resize();
  if (ctx) state.camera = clampCamera(state.camera);
  refreshLabels();
  tickClock();
  root.setInterval(tickClock, 15000);
  root.setInterval(refreshTicket, 60000);
  // Coming back from a page (?at=…) lands at that door without replaying the tour.
  if (!arrival && store.get('nudge_town_tour_done') !== '1') startTour();
  else els('townDialog').hidden = true;
  if (arrival) toast(`回到${arrival.name}門口。`, 2200);
  if (ctx) root.requestAnimationFrame(frame);
})(typeof globalThis !== 'undefined' ? globalThis : this);

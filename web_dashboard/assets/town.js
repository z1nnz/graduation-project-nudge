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
  const EXTENT = { x: 0, y: 0, w: MAP_W, h: MAP_H };
  const BOUNDS = { x: 10, y: 0.22 * MAP_H, w: MAP_W - 20, h: 0.76 * MAP_H };
  const START = n(0.475, 0.66);
  const SPEED = 150;
  const RADIUS = 10;
  const REACH = 46;
  // The fountain is interactive, with an approach south of its basin.
  const blockers = BUILDINGS.filter(b => b.id !== 'plaza').map(b => b.rect);
  blockers.push(r(.451, .488, .059, .069));
  if (atmosphereCore?.OWL) {
    const { x, y } = atmosphereCore.OWL;
    blockers.push(r(x - .014, y - .029, .028, .053));
  }

  const TOUR = [
    { at: null, text: '我是歐莉。點地面走路，點建築就能進去。右上角也有建築列表。' },
    { at: 'board', text: '找阿紙排這週的任務。到了那天，打開 App 就看得到。' },
    { at: 'cabin', text: '夥伴在書桌等你。想開始專注，就打開 App。' },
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
  const startAt = arrival ? core.walkPath(START, arrival.door, blockers, BOUNDS, RADIUS).at(-1) || START : START;
  const state = {
    player: { ...startAt },
    target: null,
    keys: new Set(),
    pendingKeyDirection: null,
    camera: { ...startAt },
    panel: null,
    panelReturnFocus: null,
    zoom: 1,
    level: 1,
    uid: null,
    authPending: true,
    receipts: [],
    tour: -1,
    near: null,
    face: 'south',
    faceIndex: null,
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
  };

  const mapImage = new Image();
  const mapLoading = els("townMapLoading");
  imageLoader.load(mapImage, 'assets/town/town_map.jpg', () => enterStatic('小鎮地圖載入失敗'));
  let playerImage = null;
  const guideImage = doc.querySelector('.town-dialog-portrait');
  if (guideImage) imageLoader.load(guideImage, 'assets/town/guide.webp');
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
  // Character art has wide transparent margins; draw only the visible box.
  let playerCrop = null;
  function cropPlayerImage(image) {
    try {
      const c = doc.createElement('canvas');
      c.width = image.naturalWidth;
      c.height = image.naturalHeight;
      const g = c.getContext('2d');
      g.drawImage(image, 0, 0);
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
      return maxX > minX ? { x: minX, y: minY, w: maxX - minX + 2, h: maxY - minY + 2 } : null;
    } catch { return null; }
  }

  function setAppearance(faceIndex) {
    if (state.faceIndex === faceIndex) return;
    state.faceIndex = faceIndex;
    const portrait = els('townAvatar');
    portrait.hidden = true;
    playerCrop = null;
    playerImage = null;
    walkImages = {};
    if (faceIndex === null) return;
    const image = new Image();
    playerImage = image;
    image.addEventListener('load', () => {
      if (playerImage !== image) return;
      playerCrop = cropPlayerImage(image);
      portrait.src = image.src;
      portrait.hidden = false;
    });
    imageLoader.load(image, `assets/avatar/characters/character_${faceIndex}.png`);
    loadWalkImages(faceIndex);
  }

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
    if (mapLoading) mapLoading.hidden = true;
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

  let labelTop = 64, hudBoxes = [];
  let zoomTouched = false;
  function resize() {
    if (!ctx) return;
    const dpr = Math.min(root.devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    doc.body.dataset.townLayout = canvas.clientHeight > canvas.clientWidth * 1.05 ? 'tall' : 'wide';
    // Phones start close enough that people read at game size (the camera
    // follows the player), like the desktop view does.
    if (!zoomTouched) setZoom(canvas.clientWidth < 560 ? phoneZoom() : 1);
    else setZoom(state.zoom);
    // Keep building signs below the top bar.
    const bar = doc.querySelector('.town-hud-identity')?.getBoundingClientRect?.();
    labelTop = bar ? Math.max(64, bar.bottom + 30) : 64;
    measureHud();
  }

  // Signs never slide under the panels on top of the map.
  function measureHud() {
    const at = canvas.getBoundingClientRect?.();
    hudBoxes = !at || !doc.querySelectorAll ? [] : [...doc.querySelectorAll('.town-hud, .town-quest-tracker, .town-crowd, .town-hotbar')]
      .map(n => n.getBoundingClientRect()).filter(r => r.width && r.height)
      .map(r => ({ l: r.left - at.left - 4, r: r.right - at.left + 4, t: r.top - at.top - 4, b: r.bottom - at.top + 4 }));
  }
  root.setInterval?.(measureHud, 1500);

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

  function travelTo(destination, building = null) {
    state.keys.clear();
    const points = core.walkPath(state.player, destination, blockers, BOUNDS, RADIUS);
    state.target = points.length ? { points, building } : null;
    if (!state.target) toast('那裡走不到，請點附近的地面。', 1600);
    return state.target;
  }

  function goToBuilding(building) {
    if (!building || state.panel || state.sceneOpen || state.actorDialog) return;
    if (state.static) { openPanel(building); return; }
    if (state.tour >= 0) endTour();
    const route = travelTo(building.door, building);
    if (!route) return;
    if (reducedMotion) {
      state.player = route.points.at(-1);
      enter(building);
    } else {
      showJourney(building);
    }
  }

  const guideButtons = [...doc.querySelectorAll('[data-town-guide]')];
  for (const button of guideButtons) {
    button.addEventListener('click', () => goToBuilding(byId(button.dataset.townGuide)));
  }
  els('townJourneyStop').addEventListener('click', () => {
    const button = guideButtons.find(item => item.dataset.townGuide === state.target?.building?.id);
    state.target = null;
    (button || els('townDirectoryToggle')).focus({ preventScroll: true });
  });
  let journey = null;
  function showJourney(building) {
    if (journey === building) return;
    journey = building;
    els('townJourneyLabel').textContent = building ? '前往' + building.name : '';
    els('townJourney').hidden = !building;
    for (const button of guideButtons) button.classList.toggle('is-tracking', button.dataset.townGuide === building?.id);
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
    showJourney(null);
    renderPanel(b);
    els('townPanel').hidden = false;
    const first = els('townPanel').querySelector('.town-panel-list a, .town-panel-list button') || els('townPanelClose');
    first.focus({ preventScroll: true });
  }

  // The panel is a modal dialog: keyboard focus cycles inside it.
  function trapPanelFocus(event) {
    const items = [...els('townPanel').querySelectorAll('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])')]
      .filter(item => !item.hidden && item.offsetParent !== null);
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    const inside = els('townPanel').contains(doc.activeElement);
    if (event.shiftKey && (!inside || doc.activeElement === first)) { event.preventDefault(); last.focus({ preventScroll: true }); }
    else if (!event.shiftKey && (!inside || doc.activeElement === last)) { event.preventDefault(); first.focus({ preventScroll: true }); }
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
      ? `${b.name}要角色 Lv ${b.minLevel} 才會開放（目前 Lv ${state.level}）。完成任務和專注就會升級。`
      : b.desc;
    const list = els('townPanelList');
    list.textContent = '';
    for (const dest of routes.destinationsFor(b.id, { includePlanned: true })) {
      list.appendChild(panelEntry(dest));
    }
    // Interior art and object spots, when the page loaded town_hall_view.js.
    root.NudgeTownHallView?.decorate(b, els('townPanel'), list, locked, state.faceIndex);
  }

  function panelEntry(dest) {
    const li = doc.createElement('li');
    li.dataset.dest = dest.id;
    const entry = state.authPending && dest.auth === 'login'
      ? { kind: 'checking', reason: '正在確認登入狀態' }
      : routes.entryState(dest, viewer());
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
          store.set('nudgePostLoginRedirect', dest.href.split('#')[0]);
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
    const source = ['demo','mixed'].includes(dest.source) ? '・' + SOURCE_LABELS[dest.source] : '';
    note.textContent = `${entry.reason || (entry.kind === 'open' ? '進入' : '')}${source}`;
    control.append(title, note);
    li.appendChild(control);
    return li;
  }

  els('townPanelClose').addEventListener('click', closePanel);

  function buildingAt(p) {
    return BUILDINGS.find(b => p.x >= b.rect.x && p.x <= b.rect.x + b.rect.w && p.y >= b.rect.y && p.y <= b.rect.y + b.rect.h) || null;
  }

  let longPressTimer = null;
  const clearLongPress = () => { if (longPressTimer) root.clearTimeout(longPressTimer); longPressTimer = null; };
  canvas.addEventListener('pointerup', clearLongPress);
  canvas.addEventListener('pointercancel', clearLongPress);
  canvas.addEventListener('pointerdown', event => {
    if (state.tour >= 0 || state.panel || state.sceneOpen || state.actorDialog ||
      !els('townSettings').hidden || !els('townAccount').hidden || !els('townEmoteWheel').hidden || !els('townGame').hidden) return;
    canvas.focus({ preventScroll: true });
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
    if (b) {
      goToBuilding(b);
    } else {
      travelTo(p);
    }
  });

  doc.addEventListener('keydown', event => {
    if (event.defaultPrevented) return;
    if (event.target?.closest?.('input, textarea, select, [contenteditable]')) return;
    const key = event.key.toLowerCase();
    if (!els('townSettings').hidden || !els('townAccount').hidden || !els('townEmoteWheel').hidden) return;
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
      else if (key === 'tab') trapPanelFocus(event);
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
      if (!event.repeat) state.pendingKeyDirection = keyboardDirection();
    }
    if (!els('townGame').hidden) return;
    const onMap = !event.target || event.target === doc.body || event.target === canvas;
    if ((key === 'f' || (key === 'enter' && onMap)) && state.actorNear) speakActor(state.actorNear);
    else if (state.near && (key === 'f' || (key === 'enter' && onMap))) enter(state.near);
  });
  doc.addEventListener('keyup', event => state.keys.delete(event.key.toLowerCase()));
  root.addEventListener('blur', () => { state.keys.clear(); state.pendingKeyDirection = null; if (game.running) toggleGamePause(); });
  doc.addEventListener('visibilitychange', () => {
    if (doc.hidden && game.running) toggleGamePause();
    if (!doc.hidden && ctx && !state.static) { last = performance.now(); queueFrame(); }
  });
  doc.addEventListener('nudge-town-preference', event => {
    reducedMotion = Boolean(event.detail?.reducedMotion);
  });
  doc.addEventListener('nudge-town-travel', event => {
    const building = byId(event.detail?.buildingId);
    if (!building || state.static || state.sceneOpen || state.panel) return;
    if (travelTo(building.door)) toast(`走向${building.name}門口…`, 1600);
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
    canvas.focus({ preventScroll: true });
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
    if (!list.length) { toast('還沒有休息券。完成一次 25 分鐘以上的專注，就能來玩。'); return; }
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
  function keyboardDirection() {
    let x = 0; let y = 0;
    if (state.keys.has('a') || state.keys.has('arrowleft')) x -= 1;
    if (state.keys.has('d') || state.keys.has('arrowright')) x += 1;
    if (state.keys.has('w') || state.keys.has('arrowup')) y -= 1;
    if (state.keys.has('s') || state.keys.has('arrowdown')) y += 1;
    if (x || y) { const len = Math.hypot(x, y); return { x: x / len, y: y / len }; }
    return null;
  }

  function moveDirection() {
    const direction = keyboardDirection() || state.pendingKeyDirection;
    state.pendingKeyDirection = null;
    if (direction) return direction;
    const route = state.target;
    if (route) {
      while (route.points.length) {
        const point = route.points[0];
        const dx = point.x - state.player.x, dy = point.y - state.player.y;
        const distance = Math.hypot(dx, dy);
        if (distance > 0.001) return { x: dx / distance, y: dy / distance, distance };
        route.points.shift();
      }
      state.target = null;
      enter(route.building);
    }
    return null;
  }

  let last = performance.now();
  let frameQueued = false;
  function queueFrame() {
    if (frameQueued) return;
    frameQueued = true;
    root.requestAnimationFrame(frame);
  }
  function frame(now) {
    frameQueued = false;
    if (state.static || !ctx) return;
    if (doc.hidden) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!els('townGame').hidden) { if (game.running) tickGame(now); queueFrame(); return; }

    const dir = state.tour < 0 && !state.panel && !state.sceneOpen && !state.actorDialog &&
      els('townSettings').hidden && els('townAccount').hidden && els('townEmoteWheel').hidden ? moveDirection() : null;
    if (dir) {
      const before = state.player;
      if (dir.distance == null) {
        state.player = core.step(before, dir, dt, SPEED, blockers, BOUNDS, RADIUS);
      } else {
        // The whole segment was checked when we planned the route.
        const travel = Math.min(SPEED * dt, dir.distance);
        state.player = { x: before.x + dir.x * travel, y: before.y + dir.y * travel };
      }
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
    } else {
      state.moving = false;
      state.walking = 0;
    }

    const tourStep = state.tour >= 0 ? TOUR[state.tour] : null;
    const deadZone = (delta, radius) => Math.sign(delta) * Math.max(0, Math.abs(delta) - radius);
    const focus = tourStep ? (tourStep.at ? byId(tourStep.at).door : state.player) : {
      x: state.camera.x + deadZone(state.player.x - state.camera.x, canvas.clientWidth * 0.18 / scale()),
      y: state.camera.y + deadZone(state.player.y - state.camera.y, canvas.clientHeight * 0.18 / scale()),
    };
    const goal = clampCamera(focus);
    const ease = reducedMotion ? 1 : Math.min(1, dt * 4);
    state.camera = { x: state.camera.x + (goal.x - state.camera.x) * ease, y: state.camera.y + (goal.y - state.camera.y) * ease };

    state.near = state.tour < 0 ? core.nearestDoor(state.player, BUILDINGS, REACH) : null;
    const actors = atmosphere?.actors(now, reducedMotion) || [];
    state.actorNear = actors.reduce((closest, actor) => {
      const distance = Math.hypot(state.player.x - actor.x * MAP_W, state.player.y - actor.y * MAP_H);
      return distance < 54 && (!closest || distance < closest.distance) ? { ...actor, distance } : closest;
    }, null);
    const currentRoute = state.target?.building || null;
    showJourney(currentRoute);
    const prompt = els('townPrompt');
    prompt.hidden = Boolean(currentRoute) || (!state.near && !state.actorNear) || Boolean(state.panel) || state.sceneOpen || state.actorDialog ||
      !els('townSettings').hidden || !els('townAccount').hidden || !els('townEmoteWheel').hidden || els('townDirectory').classList.contains('is-open');
    if (!prompt.hidden) {
      const compact = canvas.clientWidth <= 640;
      const actor = state.actorNear;
      const nearby = state.near;
      const action = actor ? '交談' : '進入';
      const label = actor
        ? (compact ? actor.name : `按 F 與${actor.name}交談`)
        : !core.isUnlocked(nearby, state.level)
          ? `${nearby.name}：Lv ${nearby.minLevel} 開放`
          : (compact ? nearby.name : `按 F 進入${nearby.name}`);
      const text = els('townPromptText');
      const button = els('townPromptEnter');
      if (text.textContent !== label) text.textContent = label;
      if (button.textContent !== action) button.textContent = action;
    }

    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const s = scale();
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#1b1530';
    ctx.fillRect(0, 0, w, h);
    if (mapImage.complete && mapImage.naturalWidth > 0) {
      const origin = toScreen({ x: 0, y: 0 });
      ctx.save();
      if(['cloudy','rain'].includes(atmosphere?.weather?.().kind))ctx.filter='saturate(.35)';
      ctx.drawImage(mapImage, origin.x, origin.y, MAP_W * s, MAP_H * s);
      ctx.restore();
      if (mapLoading) mapLoading.hidden = true;
    }
    atmosphere?.draw(ctx, { buildings: BUILDINGS, speakingActorId: state.actorDialog?state.lastActorId:null, width: w, height: h, mapW: MAP_W, mapH: MAP_H,
      toScreen, scale: s, reducedMotion, hidden: doc.hidden }, now);
    if (currentRoute) {
      const start = toScreen(state.player);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      for (const next of state.target.points) {
        const point = toScreen(next);
        ctx.lineTo(point.x, point.y);
      }
      ctx.setLineDash([4, 7]);
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#382421a8';
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.strokeStyle = '#ffe5a0';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
    const destination = state.target?.points.at(-1);
    if (destination) {
      const point = toScreen(destination);
      ctx.beginPath();
      ctx.ellipse(point.x, point.y, 10, 6, 0, 0, Math.PI * 2);
      ctx.strokeStyle = '#51351f';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.strokeStyle = '#ffe290';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    // Friends who share their walk appear here (town_crowd.js, optional).
    root.NudgeTownCrowd?.draw(ctx, { toScreen, scale: s, mapW: MAP_W, mapH: MAP_H, reducedMotion, self: state.player });
    root.NudgeTownCrowd?.report({ x: state.player.x / MAP_W, y: state.player.y / MAP_H, facing: state.face, emote: state.emoteType });
    // #200 H3: festival decorations and town-goal fireworks (town_festival.js, optional).
    root.NudgeTownFestival?.draw(ctx, { toScreen, scale: s, width: w, height: h, mapW: MAP_W, mapH: MAP_H, reducedMotion }, now);
    if (playerImage?.complete && playerImage.naturalWidth) {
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
    } else {
      const p = toScreen(state.player);
      ctx.fillStyle = '#ffd47b';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 6 * s, 4 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    root.NudgeTownHud?.setPlayer(state.player, now);
    // Signs never pile up: the building nearest the player keeps its sign and
    // any sign that would overlap one already placed is hidden this frame.
    const placed = hudBoxes.slice();
    const order = BUILDINGS.map(b => ({ b, d: Math.hypot(b.door.x - state.player.x, b.door.y - state.player.y) }))
      .sort((a, c) => (a.b === state.near ? -1 : c.b === state.near ? 1 : a.d - c.d));
    for (const { b } of order) {
      const p = toScreen(b.label);
      const el = labels.get(b.id);
      const lw = el.offsetWidth || 80, lh = el.offsetHeight || 24;
      // A sign at the edge of the screen slides in whole instead of being cut off.
      const x = p.x > -40 && p.x < w + 40 ? Math.min(Math.max(p.x, lw / 2 + 8), Math.max(lw / 2 + 8, w - lw / 2 - 8)) : p.x;
      const y = Math.max(labelTop, p.y);
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      el.classList.toggle('is-near', state.near === b);
      el.classList.toggle('is-hovered', state.hovered === b || currentRoute === b);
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
    queueFrame();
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
    state.authPending = false;
    state.uid = user?.uid || null;
    state.level = Math.max(1, Number(data?.avatarLevel) || 1);
    const face = data?.avatarProfile?.faceShapeIndex;
    setAppearance(!user ? 0 : Number.isInteger(face) && face >= 0 ? face : null);
    els('townName').textContent = user ? (data?.nickname || '自律夥伴') : '訪客';
    // Guests see no level, XP or sync status: there is no account data to show.
    els('townLevel').textContent = user ? (data ? `Lv ${state.level}` : '讀取中') : '自由探索中';
    root.NudgeTownHud?.updateUser(user, data, confirmed);
    refreshLabels();
    refreshTicket();
  }
  let connected = false;
  function connect() {
    const fb = root.firebase;
    if (connected) return;
    if (!fb?.apps?.length) {
      state.authPending = false;
      setAppearance(0);
      els('townName').textContent = '自由探索';
      els('townLevel').textContent = '登入服務暫未連線';
      els('townQuestStatus').textContent = '登入服務暫未連線';
      refreshLabels();
      return;
    }
    connected = true;
    let unsubUser = null;
    let unsubReceipts = null;
    let generation = 0;
    fb.auth().onAuthStateChanged(account => {
      const user = account?.isAnonymous ? null : account;
      const ownGeneration = ++generation;
      unsubUser?.();
      unsubReceipts?.();
      let serverSeen = false;
      state.receipts = [];
      applyUser(user, null);
      if (!user) return;
      unsubUser = fb.firestore().collection('users').doc(user.uid)
        .onSnapshot({ includeMetadataChanges: true }, snap => {
          if (ownGeneration !== generation || snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
          serverSeen = true;
          const data = snap.exists ? snap.data() : null;
          applyUser(user, data, Boolean(data));
        }, () => {
          if (ownGeneration === generation && !serverSeen) els('townLevel').textContent = '角色資料暫時無法同步';
        });
      unsubReceipts = fb.firestore().collection('activity_receipts')
        .where('actorUserId', '==', user.uid).orderBy('verifiedAt', 'desc').limit(90)
        .onSnapshot({ includeMetadataChanges: true }, snap => {
          if (ownGeneration !== generation || snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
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
    state.pendingKeyDirection = null;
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
  if (new URLSearchParams(root.location?.search).get('tour') === '1' ||
      (!arrival && store.get('nudge_town_tour_done') !== '1')) startTour();
  else els('townDialog').hidden = true;
  if (arrival) toast(`回到${arrival.name}門口。`, 2200);
  if (ctx) queueFrame();
})(typeof globalThis !== 'undefined' ? globalThis : this);

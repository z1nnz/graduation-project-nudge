(function (root) {
  'use strict';
  // Starlight garden scene. Login is enforced by app.js (this page is not
  // public); the level gate is re-checked here from the user's own document
  // so the town is never the only gate. Read-only: nothing here writes.
  //
  // Plants come from the signed-in user's own completed activity_sessions,
  // read once from the server. Cached or pending data is never drawn as a
  // grown plant: the page says "雲端確認中" until the server answers.
  const core = root.NudgeGardenCore;
  const doc = root.document;
  if (!core || !doc || doc.body?.dataset.page !== 'garden') return;
  const els = id => doc.getElementById(id);
  const reducedMotion = () => Boolean(root.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];
  const SOURCES = { app: 'App', web: '網頁', device: '裝置', health: '健康資料' };

  let started = false;
  let unsubscribeUser = null;
  let generation = 0;
  let loadToken = 0;
  let currentUid = null;
  let unlocked = false;
  let beds = null;
  let focusIndex = 0;
  const params = new URLSearchParams(root.location.search);
  if (params.get('view') === 'guide') doc.body.dataset.gardenGuide = '';
  if (params.get('view') === 'scene') doc.body.dataset.gardenWalk = '';
  const requestedPlant = params.get('plant');
  const requestedWeek = params.has('week') ? Number(params.get('week')) : null;
  function plotUrl(plot) {
    const query = new URLSearchParams({plant: plot.plant, week: String(plot.week)});
    return 'garden.html?' + query;
  }
  let openPlot = null;
  let waterTimer = 0;

  function show(view) {
    els('gardenLocked').hidden = view !== 'locked';
    els('gardenScene').hidden = view !== 'scene';
    const walk = els('gardenWalk');
    walk.hidden = view !== 'scene' || !('gardenWalk' in doc.body.dataset);
  }

  function node(tag, text, attrs) {
    const el = doc.createElement(tag);
    if (text != null) el.textContent = text;
    for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, v);
    return el;
  }

  function spriteStyle(el, plantId, stage) {
    const kind = core.plantById(plantId);
    el.dataset.plant = plantId;
    el.dataset.stage = String(stage);
    // Set inline so the path resolves against the page, not the stylesheet.
    el.style.backgroundImage = `url("assets/${kind.sprite}")`;
    el.style.setProperty('--g-frame', String(Math.max(0, stage - 1)));
  }

  function applySeason(nowMs) {
    const s = core.season(nowMs);
    els('gardenStage').dataset.season = s.id;
    els('gardenSeason').textContent = s.name;
  }

  function weekHeading(week, index, count) {
    if (index === count - 1) return '本週';
    if (index === count - 2) return '上週';
    return core.weekRange(week).split('–')[0];
  }

  function renderLegend() {
    const list = els('gardenLegend');
    list.textContent = '';
    for (const kind of core.PLANTS) {
      const first = core.formatNumber(kind.thresholds[0]);
      const last = core.formatNumber(kind.thresholds.at(-1));
      const item = node('li');
      const sprite = node('span', null, { class: 'g-sprite g-sprite-icon', 'aria-hidden': 'true' });
      spriteStyle(sprite, kind.id, 5);
      const copy = node('div');
      copy.append(node('strong', kind.name), node('span', `${kind.verb} · ${first} ${kind.unitLabel}發芽 · ${last} ${kind.unitLabel}長成`));
      item.append(sprite, copy);
      list.appendChild(item);
    }
  }

  /** Draw the grid. `beds` null means waiting for the Cloud: only bare soil. */
  function renderGrid(nowMs) {
    const grid = els('gardenGrid');
    const { weeks } = core.weekWindow(nowMs);
    grid.textContent = '';
    grid.style.setProperty('--g-weeks', String(weeks.length));
    grid.appendChild(node('span', null, { class: 'g-corner', 'aria-hidden': 'true' }));
    weeks.forEach((week, i) => {
      const heading = node('span', weekHeading(week, i, weeks.length), { class: 'g-week', 'aria-hidden': 'true' });
      if (i === weeks.length - 1) heading.classList.add('g-current-week');
      grid.appendChild(heading);
    });
    const rows = beds || core.grow([], weeks);
    let index = 0;
    for (const bed of rows) {
      const kind = core.plantById(bed.plant);
      grid.appendChild(node('span', kind.short, { class: 'g-row-label', title: kind.name, 'aria-hidden': 'true' }));
      for (const plot of bed.plots) {
        const cell = node('button', null, { type: 'button', class: 'g-plot', 'data-index': String(index), 'data-current-week': String(plot.week === weeks.at(-1)) });
        const week = core.weekNumber(plot.week).week;
        const label = beds
          ? `${kind.name}，第 ${week} 週（${core.weekRange(plot.week)}），${plot.stage ? `第 ${plot.stage} 階段${core.stageName(kind, plot.stage)}` : '空土'}`
          : `${kind.name}，第 ${week} 週，雲端確認中`;
        cell.setAttribute('aria-label', label);
        cell.tabIndex = index === focusIndex ? 0 : -1;
        if (!beds) cell.disabled = true;
        const sprite = node('span', null, { class: 'g-sprite', 'aria-hidden': 'true' });
        spriteStyle(sprite, kind.id, plot.stage);
        cell.appendChild(sprite);
        cell.addEventListener('click', () => { root.location.href = plotUrl(plot); });
        grid.appendChild(cell);
        index += 1;
      }
    }
  }

  function plotButtons() {
    return Array.from(els('gardenGrid').querySelectorAll('.g-plot'));
  }

  function onGridKey(event) {
    const buttons = plotButtons();
    const at = buttons.indexOf(doc.activeElement);
    if (at < 0) return;
    const cols = core.WEEKS_SHOWN;
    const moves = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols, Home: -(at % cols), End: cols - 1 - (at % cols) };
    if (!(event.key in moves)) return;
    event.preventDefault();
    if (event.key === 'ArrowRight' && at % cols === cols - 1) return;
    if (event.key === 'ArrowLeft' && at % cols === 0) return;
    const next = at + moves[event.key];
    if (next < 0 || next >= buttons.length) return;
    event.preventDefault();
    buttons[at].tabIndex = -1;
    buttons[next].tabIndex = 0;
    focusIndex = next;
    buttons[next].focus();
  }

  function formatSession(row) {
    const kind = core.plantById(row.plant);
    const ended = new Date(Date.parse(row.endedAt) + 8 * 3600000);
    const time = `${String(ended.getUTCHours()).padStart(2, '0')}:${String(ended.getUTCMinutes()).padStart(2, '0')}`;
    const date = `${ended.getUTCMonth() + 1}/${ended.getUTCDate()}（${WEEKDAYS[ended.getUTCDay()]}）${time}`;
    return `${date} ${SOURCES[row.source] || row.source}・${core.formatNumber(row.value)} ${kind.unitLabel}`;
  }

  function showPlot(plot) {
    const kind = core.plantById(plot.plant);
    openPlot = plot;
    els('gardenDialogTitle').textContent = kind.name;
    els('gardenDialogStage').textContent = plot.stage
      ? `第 ${plot.stage} / ${core.STAGES} 階段・${core.stageName(kind, plot.stage)}`
      : '空土';
    els('gardenDialogStory').textContent = core.describe(plot);
    const next = core.nextStage(kind, plot.total);
    const isCurrent = plot.week === core.weekStart(Date.now());
    els('gardenDialogNext').textContent = !next
      ? '這週已經長到最大了。'
      : isCurrent
        ? `本週再累積 ${core.formatNumber(next.need)} ${kind.unitLabel}${kind.verb}，就會長到第 ${next.stage} 階段。`
        : '這一週已經過去，植物會保持那週長成的樣子。';
    const list = els('gardenDialogSessions');
    list.textContent = '';
    const shown = plot.sessions.slice(-8);
    for (const row of shown) list.appendChild(node('li', formatSession(row)));
    if (plot.sessions.length > shown.length) list.appendChild(node('li', `…以及更早的 ${plot.sessions.length - shown.length} 筆`));
    list.hidden = !plot.sessions.length;
    const sprite = els('gardenDialogSprite');
    spriteStyle(sprite, kind.id, plot.stage);
    els('gardenWaterNote').textContent = '';
    els('gardenWater').disabled = !plot.stage;
    els('gardenDialog').hidden = false;
    doc.body.dataset.gardenDetail = 'true';
  }

  function clearPlot() {
    els('gardenDialog').hidden = true;
    delete doc.body.dataset.gardenDetail;
    stopWater();
    openPlot = null;
  }

  function stopWater() {
    root.clearTimeout(waterTimer);
    els('gardenDialog').classList.remove('is-watering');
  }

  function water() {
    if (!openPlot || !openPlot.stage) return;
    stopWater();
    // Restart the CSS animation; reduced motion shows still drops instead.
    void els('gardenDrops').offsetWidth;
    els('gardenDialog').classList.add('is-watering');
    els('gardenWaterNote').textContent = `你幫${core.plantById(openPlot.plant).name}澆了水。`;
    waterTimer = root.setTimeout(stopWater, reducedMotion() ? 1200 : 900);
  }

  async function fingerprintMatches(id, fingerprint) {
    const subtle = root.crypto?.subtle;
    if (!subtle) return false;
    const bytes = await subtle.digest('SHA-256', new TextEncoder().encode(fingerprint));
    return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('') === id;
  }

  async function loadSessions(uid) {
    const token = ++loadToken;
    const nowMs = Date.now();
    const span = core.weekWindow(nowMs);
    beds = null;
    clearPlot();
    applySeason(nowMs);
    renderGrid(nowMs);

    els('gardenReload').disabled = true;
    els('gardenReload').hidden = true;

    els('gardenStatus').textContent = '正在讀取花圃…';
    try {
      const result = await root.firebase.firestore().collection('activity_sessions')
        .where('actorUserId', '==', uid)
        .where('status', '==', 'completed')
        .where('endedAt', '>=', span.start)
        .where('endedAt', '<=', span.end)
        .orderBy('endedAt', 'desc')
        .limit(core.QUERY_LIMIT + 1)
        .get({ source: 'server' });
      if (token !== loadToken || uid !== currentUid) return;
      if (result.metadata?.fromCache || result.metadata?.hasPendingWrites) throw new Error('cache');
      const docs = result.docs.slice(0, core.QUERY_LIMIT);
      const rows = [];
      for (const item of docs) {
        const data = item.data();
        const parsed = core.parseSession(item.id, data, uid, nowMs);
        if (!parsed || parsed.ignored) continue;
        if (!(await fingerprintMatches(item.id, data.activityFingerprint))) continue;
        rows.push(parsed.row);
      }
      if (token !== loadToken || uid !== currentUid) return;
      beds = core.grow(rows, span.weeks);
      renderGrid(nowMs);
      const plots = beds.flatMap(b => b.plots);
      const selected = plots.find(plot => plot.plant === requestedPlant && plot.week === requestedWeek);
      if (selected) showPlot(selected);
      const inScene = 'gardenWalk' in doc.body.dataset;
      const latestWeek = span.weeks.at(-1);
      const grown = plots.filter(plot => plot.stage > 0 && (!inScene || plot.week === latestWeek)).length;
      els('gardenStatus').textContent = inScene
        ? (grown ? '本週長出 ' + grown + ' 株植物' : '這週還沒有植物長出來')
        : (grown ? '花園裡有 ' + grown + ' 株植物' : '這六週還沒有活動紀錄');
      els('gardenReload').hidden = true;
    } catch (_) {
      if (token !== loadToken || uid !== currentUid) return;
      beds = null;
      renderGrid(nowMs);

      els('gardenStatus').textContent = '花圃暫時讀不到';
      els('gardenReload').hidden = false;

    } finally {
      if (token === loadToken) els('gardenReload').disabled = false;
    }
  }

  function applyUser(uid, data) {
    const gate = core.access(data?.avatarLevel);
    els('gardenLevel').textContent = `Lv ${gate.level}`;
    if (!gate.unlocked) {
      unlocked = false;
      ++loadToken;
      clearPlot();
      els('gardenLockedText').textContent = gate.reason;
      els('gardenStatus').textContent = '花園尚未開放';
      show('locked');
      return;
    }
    show('scene');
    if (unlocked) return;
    unlocked = true;
    loadSessions(uid);
  }

  function start() {
    if (started || !root.firebase?.apps?.length) return;
    started = true;
    root.firebase.auth().onAuthStateChanged(user => {
      const own = ++generation;
      ++loadToken;
      unsubscribeUser?.();
      unsubscribeUser = null;
      unlocked = false;
      beds = null;
      currentUid = user ? user.uid : null;
      clearPlot();
      show(null);
      if (!user) {
        els('gardenStatus').textContent = '請先登入，花園只顯示你自己的行動。';
        return;
      }
      els('gardenStatus').textContent = '正在確認你的角色等級…';
      unsubscribeUser = root.firebase.firestore().collection('users').doc(user.uid)
        .onSnapshot(snap => {
          if (own !== generation) return;
          applyUser(user.uid, snap.exists ? snap.data() : null);
        }, () => {
          if (own !== generation) return;
          show(null);
          els('gardenStatus').textContent = '暫時無法讀取角色等級，請確認網路後重新整理。';
        });
    });
  }

  renderLegend();
  els('gardenGrid').addEventListener('keydown', onGridKey);
  els('gardenReload').addEventListener('click', () => { if (currentUid && unlocked) loadSessions(currentUid); });
  els('gardenWater').addEventListener('click', water);
  doc.addEventListener('firebase-ready', start);
  root.addEventListener('pagehide', () => { ++generation; ++loadToken; unsubscribeUser?.(); unsubscribeUser = null; });
  start();
})(typeof globalThis !== 'undefined' ? globalThis : this);

(function (root) {
  'use strict';
  const doc = root.document;
  const core = root.NudgeWeeklyPlannerCore;
  if (!doc || !core || doc.body?.dataset.page !== 'weekly-planner') return;
  const byId = id => doc.getElementById(id);
  const now = new Date();
  const start = core.weekStart(now);
  const days = core.weekDays(start);
  const labels = ['週一', '週二', '週三', '週四', '週五', '週六', '週日'];
  const status = byId('plannerStatus');
  const statusHome = status.parentElement;
  const statusTarget = byId('plannerStatusTarget');
  const saveButton = byId('plannerSave');
  const dayNav = byId('plannerDayNav');
  const board = byId('plannerDays');
  const today = core.taskDay(now);
  let selectedDay = today;
  const dayButtons = days.map((day, index) => {
    const button = doc.createElement('button');
    button.type = 'button';
    button.dataset.day = day;
    button.setAttribute('aria-label', labels[index] + ' ' + day.slice(5));
    button.textContent = labels[index].slice(1);
    button.addEventListener('click', () => {
      selectedDay = day;
      selectDay();
    });
    dayNav.append(button);
    return button;
  });
  function selectDay() {
    for (const button of dayButtons) button.setAttribute('aria-pressed', String(button.dataset.day === selectedDay));
    for (const day of board.children) day.dataset.selected = String(day.dataset.day === selectedDay);
  }
  function focusTask(id) {
    const card = [...doc.querySelectorAll('.planner-task')].find(node => node.dataset.taskId === id);
    if (card?.offsetWidth) card.querySelector('select')?.focus();
    else dayButtons[days.indexOf(selectedDay)]?.focus();
  }
  let connected = false;
  let unavailable = false;
  const retryConnection = byId("plannerRetryConnection");
  let generation = 0;
  let user = null;
  let tasks = [];
  let draftTasks = [];
  let slots = {};
  let revision = 0;
  let saving = false;
  let dirty = false;
  let loaded = false;
  byId('plannerWeek').textContent = `${start} — ${days[6]}`;
  function setStatus(message, kind = '') { status.textContent = message; status.dataset.kind = kind; }
  function taskCard(task) {
    const card = doc.createElement('div');
    card.className = 'planner-task';
    card.draggable = !saving;
    card.dataset.taskId = task.id;
    card.addEventListener('dragstart', event => event.dataTransfer.setData('text/plain', task.id));
    const title = doc.createElement('strong');
    title.textContent = task.title;
    const label = doc.createElement('label');
    label.textContent = '安排日期';
    const select = doc.createElement('select');
    select.setAttribute('aria-label', `安排「${task.title}」的日期`);
    const assigned = days.find(day => (slots[day] || []).includes(task.id)) || '';
    for (const [value, name] of [['', '待安排'], ...days.map((day, index) => [day, labels[index]])]) {
      const option = doc.createElement('option');
      option.value = value;
      option.textContent = name;
      select.append(option);
    }
    select.value = assigned;
    select.disabled = saving;
    select.addEventListener('change', () => {
      try {
        if (select.value) {
          slots = core.assign(slots, task.id, select.value, start);
          selectedDay = select.value;
        }
        else slots = Object.fromEntries(Object.entries(slots).map(([day, ids]) => [day, ids.filter(id => id !== task.id)]));
        dirty = hasPlanChanges();
        render();
        focusTask(task.id);
        setStatus(dirty ? '有變更，記得儲存。' : '', dirty ? 'draft' : 'ready');
      } catch (error) { setStatus(error.message, 'error'); render(); focusTask(task.id); }
    });
    label.append(select);
    const controls = doc.createElement('div');
    controls.className = 'planner-task-controls';
    controls.append(label);
    card.append(title, controls);
    if (task._draft) {
      const discard = doc.createElement('button');
      discard.type = 'button';
      discard.className = 'planner-discard';
      discard.textContent = '移除草稿';
      discard.setAttribute('aria-label', `移除草稿「${task.title}」`);
      discard.disabled = saving;
      discard.addEventListener('click', () => {
        draftTasks = draftTasks.filter(item => item.id !== task.id);
        slots = Object.fromEntries(Object.entries(slots).map(([day, ids]) => [day, ids.filter(id => id !== task.id)]));
        dirty = hasPlanChanges();
        render();
        byId('plannerTaskTitle').focus();
        setStatus(dirty ? '草稿已移除，記得儲存其他變更。' : '草稿已移除。', dirty ? 'draft' : 'ready');
      });
      controls.append(discard);
    }
    return card;
  }
  let savedSlots = {};
  function hasPlanChanges() {
    return draftTasks.length > 0 || days.some(day => {
      const before = savedSlots[day] || [];
      const after = slots[day] || [];
      return before.length !== after.length || before.some((id, index) => id !== after[index]);
    });
  }

  function render() {
    const statusParent = loaded ? statusTarget : statusHome;
    if (status.parentElement !== statusParent) statusParent.append(status);
    const tray = byId('plannerTasks');
    byId('plannerTaskTitle').disabled = !loaded || saving;
    byId('plannerAddTask').disabled = !loaded || saving;
    tray.replaceChildren(); board.replaceChildren();
    const all = [...tasks, ...draftTasks];
    const assigned = new Set(Object.values(slots).flat());
    const unassigned = all.filter(task => !assigned.has(task.id));
    for (const task of unassigned) tray.append(taskCard(task));
    if (loaded && !unassigned.length) {
      const empty = doc.createElement('p');
      empty.className = 'story-empty';
      empty.textContent = '待安排的任務會出現在這裡。';
      tray.append(empty);
    }
    const loads = core.workload(slots, start);
    for (const [index, load] of loads.entries()) {
      const day = doc.createElement('section');
      day.className = 'planner-day'; day.dataset.day = load.day; day.dataset.today = String(load.day === today);
      const heading = doc.createElement('h3');
      const date = doc.createElement('span');
      date.textContent = load.day.slice(5);
      heading.append(labels[index] + " ", date);
      const count = doc.createElement('p'); count.textContent = `${load.count} 件任務`;
      if (load.warning) { count.className = 'planner-warning'; count.textContent += ' · 記得留白'; }
      const list = doc.createElement('div'); list.className = 'planner-day-list';
      for (const task of all.filter(item => (slots[load.day] || []).includes(item.id))) list.append(taskCard(task));
      day.append(heading, count, list);
      day.addEventListener('dragover', event => { event.preventDefault(); day.classList.add('is-dragover'); });
      day.addEventListener('dragleave', () => day.classList.remove('is-dragover'));
      day.addEventListener('drop', event => {
        event.preventDefault(); day.classList.remove('is-dragover');
        const id = event.dataTransfer.getData('text/plain');
        if (saving || !all.some(task => task.id === id)) return;
        try { slots = core.assign(slots, id, load.day, start); dirty = hasPlanChanges(); render(); setStatus(dirty ? '有變更，記得儲存。' : '', dirty ? 'draft' : 'ready'); }
        catch (error) { setStatus(error.message, 'error'); }
      });
      board.append(day);
    }
    selectDay();
    byId('plannerLogin').hidden = unavailable || Boolean(user && !user.isAnonymous);
    retryConnection.hidden = !unavailable;
    byId('plannerWorkspace').hidden = !loaded;
    saveButton.disabled = !user || saving || !loaded || !dirty;
  }
  async function load() {
    const request = ++generation;
    loaded = false;
    render();
    if (!user || user.isAnonymous) { setStatus('登入後就能排這週的任務。', 'guest'); return; }
    setStatus('正在讀取本週任務…', 'loading');
    try {
      const snap = await root.firebase.firestore().collection('users').doc(user.uid).get({ source: 'server' });
      if (request !== generation) return;
      if (!snap.exists) throw new Error('找不到使用者資料，請先完成帳號設定。');
      const data = snap.data();
      tasks = core.availableTasks(data.tasks, user.uid);
      draftTasks = [];
      const plan = data.webWeeklyPlans?.[start];
      revision = Number.isSafeInteger(plan?.revision) ? plan.revision : 0;
      slots = core.normalizeSlots(plan?.slots, tasks.map(task => task.id), start);
      savedSlots = slots;
      dirty = false;
      loaded = true;
      render(); setStatus('', 'ready');
    } catch (error) { if (request === generation) setStatus(error.message || '讀取失敗，請稍後重試。', 'error'); }
  }
  byId('plannerNewTask').addEventListener('submit', event => {
    event.preventDefault();
    const input = byId('plannerTaskTitle');
    const title = input.value.trim();
    if (saving) return;
    if (!user || user.isAnonymous) { setStatus('請先登入再新增任務。', 'error'); return; }
    if (!loaded) { setStatus('週計畫還在讀取，請稍等一下。', 'error'); return; }
    if (!title) { setStatus('請先輸入任務名稱。', 'error'); input.focus(); return; }
    if (title.length > 80) { setStatus('任務名稱最多 80 個字。', 'error'); return; }
    if (draftTasks.length >= 12) { setStatus('一次最多新增 12 件任務，請先儲存。', 'error'); return; }
    const id = root.crypto?.randomUUID?.();
    if (!id) { setStatus('瀏覽器無法建立安全的任務識別碼，請更新瀏覽器。', 'error'); return; }
    draftTasks.push({ id, userId: user.uid, title, _draft: true });
    let placed = '';
    try { slots = core.assign(slots, id, selectedDay, start); placed = labels[days.indexOf(selectedDay)]; } catch { /* day is full: stays unscheduled */ }
    input.value = ''; dirty = true; render();
    setStatus(placed ? '已排進' + placed + '，記得儲存。' : '已加入待安排，記得儲存。', 'draft');
  });
  saveButton.addEventListener('click', async () => {
    if (saving || !dirty || !loaded || !user || user.isAnonymous) return;
    const uid = user.uid;
    const request = generation;
    const pending = draftTasks.map(({ id, title }) => ({ id, title }));
    const proposed = JSON.parse(JSON.stringify(slots));
    const expected = revision;
    saving = true; render(); setStatus('正在儲存…', 'loading');
    try {
      const db = root.firebase.firestore();
      const ref = db.collection('users').doc(uid);
      const published = await db.runTransaction(async transaction => {
        const snap = await transaction.get(ref);
        if (!snap.exists) throw new Error('找不到使用者資料。');
        const data = snap.data();
        const remotePlan = data.webWeeklyPlans?.[start];
        const remoteRevision = Number.isSafeInteger(remotePlan?.revision) ? remotePlan.revision : 0;
        if (remoteRevision !== expected) throw new Error('另一個裝置已更新本週計畫。請重新整理頁面後再安排。');
        const remoteTasks = Array.isArray(data.tasks) ? data.tasks : [];
        const existingIds = new Set(core.availableTasks(remoteTasks, uid).map(task => task.id));
        const now = new Date().toISOString();
        const additions = pending.map(task => ({ id: task.id, userId: uid, title: task.title,
          category: '自定義', taskType: 'fixed', priority: 'medium', isDone: false,
          isSystemTask: false, isAutoTracked: false, sourceType: 'manual', createdAt: now, updatedAt: now }));
        if (additions.some(task => remoteTasks.some(other => other?.id === task.id))) throw new Error('任務識別碼已存在，請重新整理頁面。');
        const validIds = [...existingIds, ...additions.map(task => task.id)];
        const safeSlots = core.normalizeSlots(proposed, validIds, start);
        transaction.update(ref, {
          ...(additions.length ? { tasks: [...remoteTasks, ...additions] } : {}),
          [`webWeeklyPlans.${start}`]: { revision: expected + 1, slots: safeSlots, updatedAt: now },
        });
        return { slots: safeSlots, tasks: core.availableTasks([...remoteTasks, ...additions], uid) };
      });
      if (request !== generation) return;
      revision += 1;
      tasks = published.tasks;
      savedSlots = slots = published.slots;
      draftTasks = [];
      dirty = false;
      render(); setStatus('本週計畫已儲存。', 'ready');
    } catch (error) { if (request === generation) setStatus(error.message || '儲存失敗，草稿還在此頁。', 'error'); }
    finally { if (request === generation) { saving = false; render(); } }
  });
  function connect() {
    if (connected || unavailable || !root.firebase?.apps?.length || typeof root.firebase.auth !== "function") return;
    connected = true;
    root.firebase.auth().onAuthStateChanged(next => {
      if (unavailable) return;
      user = next;
      loaded = false;
      saving = false;
      tasks = [];
      draftTasks = [];
      savedSlots = slots = {};
      dirty = false;
      render();
      load();
    });
  }
  doc.addEventListener("firebase-unavailable", () => {
    generation++;
    unavailable = true;
    loaded = false;
    saving = false;
    render();
    setStatus("暫時無法連線，請檢查網路後重試。", "error");
  });
  retryConnection.addEventListener("click", () => root.location.reload());
  doc.addEventListener('firebase-ready', connect); connect(); render();
})(typeof globalThis !== 'undefined' ? globalThis : this);

(function (root) {
  'use strict';
  // Mounts a living social scene for the page named by <body data-living-room>.
  // The companion leads to the page section or to another room.
  const doc = root.document;
  // Mount after every synchronous page script (sprite player, dialog, app.js
  // listeners) has run, whatever order the page lists them in.
  if (doc.readyState === 'loading') { doc.addEventListener('DOMContentLoaded', start, { once: true }); return; }
  start();
  function start() {
  const key = doc.body?.dataset.livingRoom;
  const config = root.NudgeSocialRooms?.[key];
  if (!config || !root.NudgeLivingRoom?.mount || !root.NudgeSceneRoom) return;

  if (key === 'friend' && doc.body.dataset.friendView === 'detail') return;
  const main = doc.querySelector('main') || doc.body;
  config.prepare?.(doc);
  const roomId = new URLSearchParams(root.location.search).get('room');
  const roomEntries = key !== 'rooms' ? null : roomId ? [
    { id: 'shelf', label: '我的活動', selector: '[data-room-session-panel]' },
    { id: 'table', label: '自習座位', selector: '.room-stage-panel' },
    { id: 'clock', label: '一起專注', selector: '[data-focus-round], [data-round-unavailable]' },
    { id: 'door', label: '聊天室', href: 'room-chat.html?room=' + encodeURIComponent(roomId) },
    { id: 'roster', label: '房間成員', selector: '.room-interaction-grid > aside' },
    { id: 'manage', label: '管理房間', selector: '[data-room-moderation]', linkOnIndex: false },
    { id: 'window', label: '語音自習室', selector: '[data-voice-room], [data-voice-unavailable]' },
    { id: 'lamp', label: '分享近況', selector: '.room-resonance-panel' },
    { id: 'notes', label: '房間歷程', selector: '.room-events-panel' },
  ] : [
    { id: 'board', label: '找自律房', selector: '[data-room-lobby]' },
    { id: 'shelf', label: '我的房間', selector: '.room-list-panel' },
    { id: 'create', label: '建立房間', selector: '.room-lobby-editor' },
    { id: 'room-info', label: '房間資訊', selector: '.room-lobby-editor', linkOnIndex: false },
  ];
  const entries = roomEntries || config.pages;
  const art = config.layouts?.wide?.art || config.layouts?.tall?.art;
  let navigation;
  const sections = new Map();
  for (const o of config.objects) {
    if (!o.section) continue;
    sections.set(o.id, o.section);
  }
  for (const sel of config.hide || []) doc.querySelectorAll(sel).forEach(n => { n.hidden = true; n.dataset.livingHidden = '1'; });

  const reduced = () => root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function leave(href) {
    if (reduced()) { root.location.href = href; return; }
    doc.body.classList.add('living-leaving');
    root.setTimeout(() => { root.location.href = href; }, 220);
  }
  function visitSection(id) {
    const selector = sections.get(id);
    if (!selector) return false;
    // The hall and the courtyard keep their panels closed until their opener is pressed.
    const target = doc.querySelector(selector);
    const panels = target?.matches('[data-community-panel]') ? [target] : [...target?.querySelectorAll('[data-community-panel]') || []];
    const panel = panels.every(node => node.hidden) && panels[0];
    if (panel) {
      doc.querySelector(`[data-community-open="${panel.dataset.communityPanel}"]`)?.click();
    }
    const section = [...doc.querySelectorAll(selector)].find(node => node.getClientRects().length);
    return root.NudgeSceneRoom.visitSection(section);
  }

  let host = config.host ? doc.querySelector(config.host) : null;
  if (!host) {
    host = doc.createElement('div');
    host.className = 'facility-inline-scene';
    main.append(host);
  }
  const room = root.NudgeLivingRoom.mount({
    host,
    title: config.title,
    npc: config.npc,
    companion: config.companion || 'companion',
    layouts: config.layouts,
    far: config.far,
    near: config.near,
    greeting: config.greeting ? () => config.greeting(doc) : [],
    tips: config.tips || [],
    objects: config.objects.map(o => ({
      ...o,
      goes: Boolean(o.href || o.section),
      onUse: o.href || o.section ? r => {
        const href = navigation?.hrefFor(o.id) || o.href;
        if (href) { leave(href); return; }
        if (!visitSection(o.id)) r.say([key === 'rooms' ? '先選一間自律房吧。' : o.empty || '這裡目前沒有內容。']);
      } : o.say ? r => r.say(o.say(doc)) : null,
    })),
  });
  root.NudgeLivingPage = room;
  doc.body.classList.add('living-arrived');
  for (const sel of config.float || []) {
    const node = doc.querySelector(sel);
    if (!node) continue;
    node.classList.add('room-float', 'living-float');
    room.stage.append(node);
  }
  config.afterMount?.(room, doc);
  if (entries && root.NudgeSectionPages) {
    navigation = root.NudgeSectionPages.mount({
      main,
      entries,
      indexLabel: key === 'rooms' && roomId ? '回自律房' : '回' + config.title,
      scene: host,
      art,
      keep: key === 'rooms' && roomId ? ['.room-list-panel'] : [],
      clear: key === 'rooms' ? ['target', 'invite'] : key === 'mailbox' ? ['letter', 'from'] : [],
    });
    if (!navigation.selected) room.fit?.();
    if (key === 'mailbox' && navigation.selected === 'letter') {
      const from = new URLSearchParams(root.location.search).get('from') === 'cubbies' ? 'cubbies' : 'counter';
      const back = main.querySelector('.section-page-back');
      back.href = navigation.hrefFor(from);
      back.textContent = from === 'cubbies' ? '← 回已讀信件' : '← 回未讀信件';
    }
    if (key === 'rooms' && roomId && !navigation.selected) {
      main.querySelector('.section-page-links').setAttribute('data-room-detail', '');
      main.querySelector('.room-list-panel').removeAttribute('data-section-hidden');
      main.querySelector('.room-chat-preview-panel').dataset.sectionHidden = '';
    }
    if (key === 'rooms' && roomId && navigation.selected === 'manage') {
      const back = main.querySelector('.section-page-back');
      back.href = navigation.hrefFor('roster');
      back.textContent = '← 回房間成員';
    }
  } else if (root.NudgeSectionPages) {
    const back = main.querySelector('a.community-return');
    const label = doc.querySelector('.w-hud h1')?.textContent.trim();
    if (back && label) {
      back.classList.remove('w-btn', 'community-return');
      root.NudgeSectionPages.addBanner({ main, label, back, art });
    }
  }
  const arrive = new URLSearchParams(root.location.search).get('open') || config.openOnArrive;
  if (!navigation && arrive && sections.has(arrive)) visitSection(arrive);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);

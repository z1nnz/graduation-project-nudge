(function (root) {
  'use strict';
  // Scene objects point to sections with their original controls.
  // Config lives in page_rooms.js, keyed by <body data-page>.
  const doc = root.document;
  const page = doc.body?.dataset.roomKey || doc.body?.dataset.page || doc.body?.dataset.townGate;
  const config = root.NudgePageRooms?.[page];
  if (!config || !root.NudgeSceneRoom) return;

  const sections = new Map();
  for (const o of config.objects) {
    if (!o.section) continue;
    const node = doc.querySelector(o.section);
    if (!node) continue;
    sections.set(o.id, node);
  }
  for (const sel of config.hide || []) doc.querySelectorAll(sel).forEach(n => { n.hidden = true; });

  const main = doc.querySelector(config.host || 'main');
  if (!main) return;
  const entries = {
    home: [
      { id: 'chalkboard', label: '今天可以做什麼', selector: '.quest-board-feature, .quest-board-paths' },
      { id: 'book', label: '其他小鎮設施', selector: '.quest-board-more nav' },
      { id: 'install', label: '加到主畫面', selector: '[aria-labelledby="companionInstallTitle"]' },
      { id: 'help', label: '小鎮助手', selector: '#questBoardAssistant' },
    ],
    privacy: [
      { id: 'seal', label: '健康資料同意', selector: '#privacyConsent' },
      { id: 'door', label: '匯出與刪除', selector: '#privacyRights', icon: 'landmark' },
      { id: 'banner', label: '資料政策', selector: '.hero, .privacy-details' },
    ],
    quests: [
      { id: 'board', label: '進行中的委託', selector: '[aria-labelledby="qbActiveTitle"]' },
      { id: 'map', label: '接新委託', selector: '[aria-labelledby="qbTemplatesTitle"]' },
      { id: 'desk', label: '完成的委託', selector: '[aria-labelledby="qbCertsTitle"]' },
      { id: 'request', label: '今天的請託', selector: '#request' },
      { id: 'clock', label: '同步紀錄', selector: '.qb-hero' },
    ],
    profile: [
      { id: 'card', label: '我的名片', selector: '.profile-container' },
      { id: 'posts', label: '貼文', selector: '#profilePosts', icon: 'clipboard-list' },
      { id: 'shelf', label: '成長紀錄', selector: '#profileGrowthTracks' },
    ],
  }[page];
  let navigation;
  const sceneHost = doc.createElement('div');
  sceneHost.className = 'facility-inline-scene';
  main.append(sceneHost);
  const room = root.NudgeSceneRoom.mount({
    host: sceneHost,
    title: config.title,
    npc: config.npc,
    layouts: {
      tall: {
        art: config.art, aspect: config.aspect || 2 / 3, npcAt: config.npcAt, effects: config.effects || [],
        walkers: config.walkers || [], rects: Object.fromEntries(config.objects.map(o => [o.id, [o.x, o.y, o.w, o.h]])),
      },
      ...(config.wide ? { wide: config.wide } : {}),
    },
    greeting: config.greeting ? () => config.greeting(doc) : [],
    tips: config.tips || [],
    objects: config.objects.map(o => ({
      ...o,
      onSelect: (event, r) => {
        if (o.burst) r.burst({ kind: o.burst, count: 6, from: o.id });
        const href = navigation?.hrefFor(page === 'privacy' && o.id === 'scrolls' ? 'banner' : o.id) || o.href;
        if (href) { root.location.href = href; return; }
        if (o.say) { r.say(o.say(doc)); return; }
        const node = sections.get(o.id);
        root.NudgeSceneRoom.visitSection(node);
      },
    })),
  });
  root.NudgePageRoom = room;
  if (entries && root.NudgeSectionPages) {
    navigation = root.NudgeSectionPages.mount({
      main,
      entries,
      indexLabel: '回' + config.title,
      scene: sceneHost,
      art: config.wide?.art || config.art,
    });
    if (!navigation.selected) room.fit?.();
    if (page === 'profile') {
      root.NudgeProfilePage = navigation;
      if (navigation.selected === 'shelf') main.querySelector('.profile-extras').open = true;
    }
  }
  // The page's main control floats over the scene, usable at once.
  for (const sel of config.float || []) {
    const node = doc.querySelector(sel);
    if (!node) continue;
    node.classList.add('room-float', `room-float--${page}`);
    room.stage.append(node);
  }
  if (config.float) room.fit?.();
  if (!navigation && config.openOnArrive) {
    const target = config.objects.find(o => o.id === config.openOnArrive);
    if (target && sections.get(target.id)) {
      root.NudgeSceneRoom.visitSection(sections.get(target.id));
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);

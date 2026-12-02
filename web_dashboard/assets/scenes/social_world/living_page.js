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

  const main = doc.querySelector('main') || doc.body;
  config.prepare?.(doc);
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
    root.setTimeout(() => { root.location.href = href; }, 420);
  }
  function visitSection(id) {
    const selector = sections.get(id);
    if (!selector) return false;
    const section = [...doc.querySelectorAll(selector)].find(node => node.getClientRects().length);
    if (!section) return false;
    const heading = section.matches('h1, h2, h3') ? section :
      section.querySelector('h1, h2, h3') || section;
    if (!heading.hasAttribute('tabindex')) heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    section.scrollIntoView({ block: 'start', behavior: reduced() ? 'instant' : 'smooth' });
    return true;
  }

  const room = root.NudgeLivingRoom.mount({
    host: doc.querySelector(config.host || 'main') || main,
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
      onUse: o.href ? () => leave(o.href) : o.section ? r => {
        if (!visitSection(o.id)) r.say([key === 'rooms' ? '先選一間自律房吧。' : '這裡目前無法使用。']);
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
  const arrive = new URLSearchParams(root.location.search).get('open') || config.openOnArrive;
  if (arrive && sections.has(arrive)) visitSection(arrive);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);

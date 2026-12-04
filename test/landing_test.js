'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const L = require('../web_dashboard/assets/landing.js');

const web = path.join(__dirname, '..', 'web_dashboard');
const html = fs.readFileSync(path.join(web, 'index.html'), 'utf8');

test('a pinned section reports 0 before it, 1 after it and halfway in the middle', () => {
  assert.equal(L.progress(100, 2000, 800), 0);
  assert.equal(L.progress(-1200, 2000, 800), 1);
  assert.equal(L.progress(-600, 2000, 800), 0.5);
});

test('a character walks its path during its span and stops at the end', () => {
  const start = L.along('0,0.9 1,0.9', '0.2,0.6', 0.1);
  assert.deepEqual([start.x, start.moving], [0, false]);
  const mid = L.along('0,0.9 1,0.9', '0.2,0.6', 0.4);
  assert.ok(Math.abs(mid.x - 0.5) < 1e-9 && mid.moving && mid.dx > 0);
  const end = L.along('0,0.9 1,0.9', '0.2,0.6', 0.9);
  assert.deepEqual([end.x, end.moving], [1, false]);
});

test('art covers the screen and keeps the focus point in view on phones', () => {
  const box = L.cover(390, 844, 1.5, 0.42);
  assert.ok(box.width >= 390 && box.height >= 844);
  const focusX = box.left + 0.42 * box.width;
  assert.ok(focusX > 0 && focusX < 390, 'focus point is on screen');
  assert.ok(box.left <= 0 && box.left + box.width >= 390, 'no gap at either side');
});

test('the sky turns from night to dawn and tower windows light up with progress', () => {
  const [night, dawn] = [L.skyAt(0), L.skyAt(1)];
  assert.ok(dawn[2][0] > night[2][0], 'the horizon warms up');
  assert.equal(L.litWindows(10, 0), 0);
  assert.equal(L.litWindows(10, 1), 10);
});

test('the home page has one model stage, fallback art and links to the town pages', () => {
  const sprites = require('../web_dashboard/assets/sprite_player.js');
  const ids = new Set(sprites.CATALOG.characters.map(c => c.id));
  for (const m of html.matchAll(/data-(?:wide|tall)="([^"]+)"/g)) {
    assert.ok(fs.existsSync(path.join(web, m[1])), m[1]);
  }
  for (const m of html.matchAll(/data-who="([^"]+)"/g)) assert.ok(ids.has(m[1]), m[1]);
  const scenes = html.match(/<section class="ls-scene/g) || [];
  assert.equal(scenes.length, 1);
  assert.match(html, /<canvas id="landingTown"/);
  assert.match(html, /type="module" src="assets\/landing_town\.js/);
  for (const page of ['town', 'rooms', 'personal', 'weekly-planner']) {
    assert.ok(html.includes(`href="${page}.html"`));
  }
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
});

test('reduced motion shows finished scenes instead of an animation', () => {
  const css = fs.readFileSync(path.join(web, 'assets', 'landing.css'), 'utf8');
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  const js = fs.readFileSync(path.join(web, 'assets', 'landing.js'), 'utf8');
  assert.match(js, /done \? 1 : progress/);
});

test('every 3D town landmark has a reachable entrance and an existing page', async () => {
  const core = require('../web_dashboard/assets/town_core.js');
  const { places, spawn, blockers, bounds, playerRadius } = await import('../web_dashboard/assets/town_3d_plan.mjs');
  assert.equal(new Set(places.map(place => place.id)).size, places.length);
  for (const place of places) {
    assert.ok(fs.statSync(path.join(web, place.href)).isFile(), place.href);
    const [x, y] = place.door;
    const route = core.walkPath(spawn, { x, y }, blockers, bounds, playerRadius);
    assert.deepEqual(route.at(-1), { x, y }, place.id);
  }
});

test('small town movement crosses the bridge and stops at the nearby riverbank', async () => {
  const core = require('../web_dashboard/assets/town_core.js');
  const { bounds, blockers, playerRadius } = await import('../web_dashboard/assets/town_3d_plan.mjs');
  const advance = (x, y) => {
    let position = { x, y };
    for (let i = 0; i < 64; i++) {
      position = core.step(position, { x: 0, y: 1 }, .035, 8.6, blockers, bounds, playerRadius);
    }
    return position.y;
  };
  assert.ok(advance(-23.35, 16) > 20.9);
  assert.ok(advance(-26.8, 14.6) < 17.7);
});

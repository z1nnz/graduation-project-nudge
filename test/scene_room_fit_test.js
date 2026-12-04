'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const box = {};
vm.runInContext(
  fs.readFileSync(path.join(__dirname, '..', 'web_dashboard', 'assets', 'scene_room.js'), 'utf8'),
  vm.createContext({ globalThis: box }),
);
const { reachable } = box.NudgeSceneRoom;

test('an object cut off by the cropped left edge is pulled back on screen', () => {
  // frame 530 px wide starting 70 px left of a 390 px screen
  const r = reachable([0.03, 0.2, 0.3, 0.2], { left: -70, top: 0, width: 530, height: 795 }, { width: 390, height: 795 });
  assert.ok(Math.abs(r[0] * 530 - 70) < 0.01, 'left edge sits at screen x = 0');
  assert.equal(r[2], 0.3);
});

test('an object past the right edge is pulled back, one fully inside stays put', () => {
  const frame = { left: -70, top: 0, width: 530, height: 795 };
  const right = reachable([0.85, 0.5, 0.12, 0.1], frame, { width: 390, height: 795 });
  assert.ok(Math.abs((right[0] + right[2]) * 530 - 70 - 390) < 0.01);
  assert.deepEqual([...reachable([0.4, 0.4, 0.1, 0.1], frame, { width: 390, height: 795 })], [0.4, 0.4, 0.1, 0.1]);
});

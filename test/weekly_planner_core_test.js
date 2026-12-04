const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../web_dashboard/assets/weekly_planner_core.js');

test('Taipei Nudge week starts Monday at 05:00 across UTC and year boundaries', () => {
  assert.equal(core.weekStart(new Date('2026-11-22T20:59:00Z')), '2026-11-16');
  assert.equal(core.weekStart(new Date('2026-11-22T21:01:00Z')), '2026-11-23');
  assert.deepEqual(core.weekDays('2026-12-28').at(-1), '2027-01-03');
});
test('only unfinished owned tasks are available once', () => {
  const make = (id, more = {}) => ({ id, userId: 'u1', title: id, ...more });
  assert.deepEqual(core.availableTasks([make('a'), make('a'), make('b', { userId: 'u2' }), make('c', { done: true }), make('d', { isDone: true }), make('e')], 'u1').map(t => t.id), ['a', 'e']);
});
test('assign moves one task and sanitizes stale or repeated plan entries', () => {
  const start = '2026-11-23';
  const slots = core.normalizeSlots({ '2026-11-23': ['a', 'a', 'missing'], '2026-11-24': ['a', 'b'], '2026-12-01': ['b'] }, ['a', 'b'], start);
  assert.deepEqual(slots, { '2026-11-23': ['a'], '2026-11-24': ['b'] });
  assert.deepEqual(core.assign(slots, 'a', '2026-11-24', start), { '2026-11-23': [], '2026-11-24': ['b', 'a'] });
  assert.equal(core.workload({ '2026-11-23': ['1', '2', '3', '4', '5'] }, start)[0].warning, true);
  assert.throws(() => core.assign(slots, 'a', '2026-12-01', start));
});

test('planner starts on the current Taipei task day even just before 05:00', () => {
  assert.equal(core.taskDay(new Date('2026-11-22T20:59:00Z')), '2026-11-22');
  assert.equal(core.taskDay(new Date('2026-11-22T21:00:00Z')), '2026-11-23');
});

test('planner sign-in returns to the planner and only accepts its known destination', () => {
  const gate = require('../web_dashboard/assets/town_gate_auth.js');
  assert.equal(gate.destinationForProfile({}, 'weekly-planner'), 'weekly-planner.html');
  assert.equal(gate.destinationForProfile({ avatarProfile: { faceShapeIndex: 0 } }, '//example.org'), 'town.html');
});

test('an overfull earlier day does not consume a valid slot later in the week', () => {
  const tasks = Array.from({ length: 13 }, (_, index) => 'task-' + index);
  const start = '2026-11-23';
  const plan = core.normalizeSlots({ [start]: tasks, '2026-11-24': [tasks[12]] }, tasks, start);
  assert.equal(plan[start].length, 12);
  assert.deepEqual(plan['2026-11-24'], [tasks[12]]);
});

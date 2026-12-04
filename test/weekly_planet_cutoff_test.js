const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../web_dashboard/assets/app.js'), 'utf8');
const calculate = vm.runInNewContext(
  source.slice(source.indexOf('function calculateWeeklyPlanetSettlement('), source.indexOf('function checkWeeklyPlanetSettlementWeb(')) + '\ncalculateWeeklyPlanetSettlement',
);

test('weekly planets settle the closed week at Monday 05:00 Taipei', () => {
  const data = { dailySummaries: [{ date: '2026-11-30', completedTasks: 7, totalTasks: 10 }] };
  const before = new Date('2026-12-07T04:59:59+08:00');
  const after = new Date('2026-12-07T05:00:00+08:00');
  assert.equal(calculate(data, before), null);
  const settled = calculate(data, after);
  assert.equal(settled.lastSettledWeekMonday, '2026-11-30');
  assert.equal(settled.planetCount, 1);
  assert.equal(calculate({ ...data, ...settled }, after), null);
  assert.equal(calculate({ ...data, lastSettledWeekMonday: '2026-11-30' }, after).planetCount, 1);
});

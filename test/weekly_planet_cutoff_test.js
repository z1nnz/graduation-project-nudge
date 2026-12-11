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

test('a week that reaches 70% through a late catch-up still earns its planet, once', () => {
  const at = iso => new Date(iso);
  let data = { dailySummaries: [{ date: '2026-11-23', completedTasks: 5, totalTasks: 10 }] };
  const first = calculate(data, at('2026-12-01T05:00:00+08:00'));
  assert.equal(first.planetCount, 0);
  data = { ...data, ...first };
  const second = calculate(data, at('2026-12-08T05:00:00+08:00'));
  assert.equal(second.lastSettledWeekMonday, '2026-11-30');
  data = { ...data, ...second, dailySummaries: [{ date: '2026-11-23', completedTasks: 8, totalTasks: 10 }] };
  const late = calculate(data, at('2026-12-09T10:00:00+08:00'));
  assert.equal(late.planetCount, 1);
  assert.ok(late.planetAwardedWeeks.includes('2026-11-23'));
  assert.equal(calculate({ ...data, ...late }, at('2026-12-10T10:00:00+08:00')), null);
});

test('an account settled before catch-up existed is never paid twice for an old week', () => {
  const data = {
    dailySummaries: [{ date: '2026-11-30', completedTasks: 9, totalTasks: 10 }],
    lastSettledWeekMonday: '2026-11-30', weeklyPlanetEarned: true, unlockedPlanets: ['新手星球', '綠洲星球'], planetCount: 1,
  };
  assert.equal(calculate(data, new Date('2026-12-09T10:00:00+08:00')), null);
});

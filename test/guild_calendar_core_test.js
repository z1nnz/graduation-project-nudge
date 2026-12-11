const assert = require("node:assert/strict");
const test = require("node:test");
const { days, key, navigate } = require("../web_dashboard/assets/guild_calendar_core.js");

test("month and week navigation preserve boundaries and leap dates", () => {
  const anchor = new Date(2028, 1, 29);
  assert.equal(days(anchor, "month").length, 29);
  assert.equal(key(days(anchor, "month")[0]), "2028-02-01");
  assert.deepEqual(days(anchor, "week").map(key),
    ["2028-02-27", "2028-02-28", "2028-02-29", "2028-03-01", "2028-03-02", "2028-03-03", "2028-03-04"]);
  assert.equal(key(navigate(anchor, "month", 1)), "2028-03-01");
});

test("an event that runs past midnight belongs to both days; one ending exactly at midnight does not", () => {
  const core = require("../web_dashboard/assets/guild_calendar_core.js");
  const overnight = { startsAt: new Date(2026, 11, 11, 23, 30).toISOString(), endsAt: new Date(2026, 11, 12, 1, 0).toISOString() };
  assert.deepEqual(core.eventDays(overnight), ["2026-12-11", "2026-12-12"]);
  const toMidnight = { startsAt: new Date(2026, 11, 11, 23, 0).toISOString(), endsAt: new Date(2026, 11, 12, 0, 0).toISOString() };
  assert.deepEqual(core.eventDays(toMidnight), ["2026-12-11"]);
  const evening = { startsAt: new Date(2026, 11, 11, 19, 0).toISOString(), endsAt: new Date(2026, 11, 11, 21, 0).toISOString() };
  assert.deepEqual(core.eventDays(evening), ["2026-12-11"]);
});

test("the calendar lists an overnight event on both days and shows its end date", () => {
  const js = require("node:fs").readFileSync(require("node:path").resolve(__dirname, "../web_dashboard/assets/guild_calendar.js"), "utf8");
  assert.match(js, /const visible = model\.events\.filter\(event => api\.eventDays\(event\)\.some\(day => keys\.has\(day\)\)\);/);
  assert.match(js, /visible\.filter\(item => api\.eventDays\(item\)\.includes\(stamp\.dateTime\)\)/);
  assert.match(js, /const overnight = api\.eventDays\(event\)\.length > 1;/);
});

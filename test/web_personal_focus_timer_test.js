const test = require("node:test");
const assert = require("node:assert/strict");
const round = require("../web_dashboard/assets/personal_focus_timer.js");

test("the focus link only accepts the minutes the page offers", () => {
  assert.equal(round.parseMinutes("50"), 50);
  assert.equal(round.parseMinutes("25"), 25);
  assert.equal(round.parseMinutes("-10"), 25);
  assert.equal(round.parseMinutes("2000"), 25);
  assert.equal(round.parseMinutes("abc"), 25);
  assert.equal(round.parseMinutes(null), 25);
});

test("time left comes from the deadline, so a sleeping tab does not slow the clock", () => {
  const now = 1_000_000;
  assert.equal(round.secondsLeft({ state: "active", endsAt: now + 90_500 }, now), 91);
  assert.equal(round.secondsLeft({ state: "active", endsAt: now - 5_000 }, now), 0);
  assert.equal(round.secondsLeft({ state: "paused", timeLeft: 300 }, now), 300);
});

test("a round in progress survives a reload for the same account only", () => {
  const store = new Map();
  const storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
  round.save(storage, "u1", { sessionId: "s1", focusMins: 25, state: "active", endsAt: 5 });
  assert.deepEqual(round.load(storage, "u1"), { sessionId: "s1", focusMins: 25, state: "active", endsAt: 5 });
  assert.equal(round.load(storage, "u2"), null);
  round.clear(storage, "u1");
  assert.equal(round.load(storage, "u1"), null);
  store.set("nudge_focus_round_v1:u1", "{bad json");
  assert.equal(round.load(storage, "u1"), null);
});

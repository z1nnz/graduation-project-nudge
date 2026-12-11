const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const core = require("../web_dashboard/assets/focus_round_core.js");

function memoryStorage() {
  const data = new Map();
  return { getItem: k => data.has(k) ? data.get(k) : null, setItem: (k, v) => data.set(k, String(v)) };
}

test("joining a shared focus round is remembered per room and account across reloads", () => {
  const storage = memoryStorage();
  assert.equal(core.recallJoin(storage, "room1", "u1"), null);
  core.rememberJoin(storage, "room1", "u1", 1_700_000_000_000);
  assert.equal(core.recallJoin(storage, "room1", "u1"), 1_700_000_000_000);
  assert.equal(core.recallJoin(storage, "room1", "u2"), null, "another account has not joined");
  assert.equal(core.recallJoin(storage, "room2", "u1"), null, "another room has not joined");
  assert.equal(core.recallJoin(null, "room1", "u1"), null, "no storage means nothing remembered");
});

test("the room page restores and saves the join", () => {
  const js = fs.readFileSync(path.resolve(__dirname, "../web_dashboard/assets/focus_round.js"), "utf8");
  assert.match(js, /joinedAt: core\.recallJoin\(storage\(\), options\.roomId, options\.userId\)/);
  assert.match(js, /state\.joinedAt = startAt;\s*core\.rememberJoin\(storage\(\), state\.roomId, state\.userId, startAt\);/);
});

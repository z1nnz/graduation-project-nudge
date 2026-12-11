const test = require("node:test");
const assert = require("node:assert/strict");
const { shouldOffer, heartbeatExpired, maxParticipants, ownSeatReclaimable } = require("../web_dashboard/assets/voice_room_core.js");

test("exactly the lower UID sends the opening offer for a pair", () => {
  assert.equal(shouldOffer("a", "b"), true);
  assert.equal(shouldOffer("b", "a"), false);
  assert.equal(shouldOffer("a", "a"), false);
  assert.equal(shouldOffer(undefined, "b"), false);
  assert.equal(maxParticipants, 8);
});

test("a voice heartbeat is stale at the two minute boundary", () => {
  const stamp = { toMillis: () => 1000 };
  assert.equal(heartbeatExpired(stamp, 120999), false);
  assert.equal(heartbeatExpired(stamp, 121000), true);
  assert.equal(heartbeatExpired(null, 121000), true);
});

test("your own old voice seat can be taken back when this page left it or its heartbeat stopped", () => {
  const fresh = { joinedAt: "j2", updatedAt: { toMillis: () => 100_000 } };
  assert.equal(ownSeatReclaimable(fresh, ["j1"], 110_000), false, "a live seat from another tab stays");
  assert.equal(ownSeatReclaimable(fresh, ["j2"], 110_000), true, "a seat this page already left is taken back");
  assert.equal(ownSeatReclaimable(fresh, [], 220_000), true, "a seat with no heartbeat for two minutes is taken back");
  assert.equal(ownSeatReclaimable(null, [], 0), true);
});

test("a leave that failed offline is retried and the seat can be rejoined", () => {
  const fs = require("node:fs");
  const js = fs.readFileSync(require("node:path").resolve(__dirname, "../web_dashboard/assets/voice_room.js"), "utf8");
  assert.match(js, /unreleased\.set\(state\.room\.id \+ "\|" \+ state\.joinedAt, state\)/);
  assert.match(js, /window\.addEventListener\("online", retryReleases\)/);
  assert.match(js, /if \(!own\.exists \|\| !core\.ownSeatReclaimable\(own\.data\(\), leftJoins, Date\.now\(\)\)\) return;\s*const capacity[\s\S]*?transaction\.delete\(participantRef\(state\)\);/);
});

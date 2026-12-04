const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const app = fs
  .readFileSync(path.join(root, "web_dashboard/assets/app.js"), "utf8")
  .replace(/\r\n/g, "\n");

function between(startMarker, endMarker) {
  const start = app.indexOf(startMarker);
  assert.notEqual(start, -1, `${startMarker} must exist`);
  const end = app.indexOf(endMarker, start);
  return app.slice(start, end);
}

function loadCacheHelpers(initial) {
  const data = { ...initial };
  const localStorage = {
    getItem: key => (key in data ? data[key] : null),
    setItem: (key, value) => { data[key] = String(value); },
    removeItem: key => { delete data[key]; },
  };
  const source = between("const PROFILE_CACHE_KEY", "function renderCachedOperationsCoins");
  const context = { localStorage };
  vm.runInNewContext(
    `${source}\nthis.read = readProfileDisplayCache; this.write = writeProfileDisplayCache; this.clear = clearProfileDisplayCaches;`,
    context,
  );
  return { data, read: context.read, write: context.write, clear: context.clear };
}

test("profile cache follows the authenticated owner even if the login gate changes the active ID", () => {
  const { data, read, write } = loadCacheHelpers({ nudgeActiveDemoUserId: "account-a" });
  write("account-a", { nickname: "甲", disciplineCoins: 12, tasks: ["private"] });
  data.nudgeActiveDemoUserId = "account-b";
  assert.equal(read("account-b"), null);
  delete data.nudgeActiveDemoUserId;
  assert.equal(read(null), null);
  assert.equal(read("account-a").disciplineCoins, 12);
  assert.equal(read("account-a").tasks, undefined);
  write("account-b", { nickname: "乙" });
  assert.equal(read("account-a"), null);
  assert.equal(read("account-b").nickname, "乙");
  assert.equal(read("account-b").disciplineCoins, undefined);
});

test("legacy and invalid profile caches are ignored", () => {
  const { data, read } = loadCacheHelpers({ nudgeNicknameCache: "甲" });
  assert.equal(read("account-a"), null);
  data.nudgeProfileDisplayCache = "{broken";
  assert.equal(read("account-a"), null);
  data.nudgeProfileDisplayCache = '{"ownerUid":"account-a","profile":[]}';
  assert.equal(read("account-a"), null);
});

test("clearing profile caches keeps data whose owner is not known", () => {
  const { data, clear } = loadCacheHelpers({
    nudgeProfileDisplayCache: '{"ownerUid":"account-a","profile":{"nickname":"甲"}}',
    nudgeNicknameCache: "甲",
    nudgeSignatureCache: "A-SIG",
    nudgeCoinsCache: "7771",
    nudge_tasks: '["本機任務"]',
    nudgeWebTools: "{}",
    nudge_town_tour_done: "1",
  });
  clear();
  assert.deepEqual(Object.keys(data).sort(), ["nudgeWebTools", "nudge_tasks", "nudge_town_tour_done"]);
});

test("sign-out and account switches both drop the previous user's profile caches", () => {
  const clearSession = between("const clearWebSession = () => {", "};");
  assert.match(clearSession, /clearProfileDisplayCaches\(\)/);
  const handleUser = between("const handleUser = (user) => {", 'localStorage.setItem("nudgeActiveDemoUserId", user.uid)');
  assert.match(handleUser, /readProfileDisplayCache\(user\.uid\)/);
});

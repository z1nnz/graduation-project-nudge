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
  const source = between("const PROFILE_DISPLAY_CACHE_KEYS", "function updateSidebarProfile");
  const context = { localStorage };
  vm.runInNewContext(
    `${source}\nthis.keys = PROFILE_DISPLAY_CACHE_KEYS; this.clear = clearProfileDisplayCaches;`,
    context,
  );
  return { data, keys: [...context.keys], clear: context.clear };
}

test("every profile display cache the sidebar writes is cleared on sign-out", () => {
  const sidebar = between("function updateSidebarProfile(data)", "\n}\n");
  const written = [...sidebar.matchAll(/localStorage\.setItem\("([^"]+)"/g)].map(m => m[1]);
  const { keys } = loadCacheHelpers({});
  assert.ok(written.length >= 7);
  assert.deepEqual(written.filter(key => !keys.includes(key)), []);
});

test("clearing profile caches keeps data whose owner is not known", () => {
  const { data, clear } = loadCacheHelpers({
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
  assert.match(handleUser, /previousUserId && previousUserId !== user\.uid\) clearProfileDisplayCaches\(\)/);
});

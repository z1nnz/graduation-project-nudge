const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const css = fs.readFileSync(
  path.resolve(__dirname, "../web_dashboard/assets/growth_scene.css"),
  "utf8",
);

// At 360 px an opened "查看來源" showed a 574 px activity_sessions/<id> path
// and the whole museum page scrolled sideways to 637 px.
test("museum timeline source ids wrap inside their card", () => {
  assert.match(css, /\.museum-timeline details\{overflow-wrap:anywhere\}/);
});

const onboardingCss = fs.readFileSync(
  path.resolve(__dirname, "../web_dashboard/assets/onboarding.css"),
  "utf8",
);

// On an iPhone the nickname box kept Safari's 20-character width at 26 px
// and ran past the right edge of the card, cutting off「自律使用者」.
test("onboarding fields stay inside the card on a phone", () => {
  assert.match(
    onboardingCss,
    /\.onboarding-field > input, \.onboarding-field > textarea \{ width: 100%; min-width: 0; max-width: 100%; box-sizing: border-box; \}/,
  );
});

// The wooden nameplate lost to the generic world-page input colours.
test("the nickname nameplate keeps its wood look", () => {
  assert.match(onboardingCss, /body\.world-page \.ob-plate input \{/);
});

// iPhone study hall: seats floated beside the table, Inky stood on the wall,
// the wall clock turned into a white square and seat names were dark on dark.
const hallJs = fs.readFileSync(path.resolve(__dirname, "../web_dashboard/assets/study_hall.js"), "utf8");
const hallCss = fs.readFileSync(path.resolve(__dirname, "../web_dashboard/assets/study_hall.css"), "utf8");

test("study hall seats sit on the painted chairs", () => {
  const seats = JSON.parse(hallJs.match(/const seats = (\[[\s\S]*?\]);/)[1].replace(/,\s*\]$/, "]"));
  assert.equal(seats.length, 8);
  for (const [x, y] of seats) {
    assert.ok(x >= 34 && x <= 66, "seat x " + x + " is off the table");
    assert.ok(y >= 50 && y <= 80, "seat y " + y + " is off the chairs");
  }
});

test("Inky stands on the study hall floor", () => {
  const rule = hallCss.match(/\.study-hall-guide \{[^}]*\}/)[0];
  const top = Number(rule.match(/top: (\d+)%/)[1]);
  assert.ok(top >= 50, "guide top " + top + "% is on the wall");
});

test("the study hall wall clock keeps its own look on the rooms page", () => {
  assert.match(hallCss, /\[data-page="rooms"\] \.is-study-hall \.study-room-wall-clock \{[^}]*background: transparent !important;/);
});

test("study hall seat names stay readable", () => {
  assert.match(hallCss, /\.study-hall-seat strong \{[^}]*color: var\(--w-parchment-hi\);/);
  assert.match(hallCss, /\[data-page="rooms"\] \.is-study-hall \.study-hall-seat strong \{ color: var\(--w-parchment-hi\) !important; \}/);
});

test("the procrastination monster health bar is styled, not the browser default", () => {
  assert.match(hallCss, /\.study-room-corner-monster meter::-webkit-meter-optimum-value/);
  assert.match(hallCss, /\.study-room-corner-monster meter \{[^}]*appearance: none;/);
});

// Fresh-account walk on a phone, 12/08.
const readAsset = name => fs.readFileSync(path.resolve(__dirname, "../web_dashboard/assets/" + name), "utf8");

test("the arcade score bar keeps its wood panel instead of going see-through", () => {
  assert.match(readAsset("page_flow.css"), /:not\([^)]*\.arcade-game-bar[^)]*\)/);
});

test("the arcade buddy does not stretch the sticky score bar on a phone", () => {
  assert.match(readAsset("arcade_stage.css"), /@media \(max-width: 600px\) \{\s*\.arcade-game-bar \.as-buddy \{ display: none; \}/);
});

test("onboarding shows the companion the player picked, not always the first one", () => {
  const scene = readAsset("onboarding_scene.js");
  assert.match(scene, /pose_' \+ chosen \+ '_cheer\.png/);
  assert.match(readAsset("onboarding.css"), /\.ob-chosen \{/);
});

test("study hall seats show each member's own character", () => {
  assert.doesNotMatch(hallJs, /roomType === "exercise" \? options\.scene\.seats\.slice\(0, 8\) : \[\]/);
  assert.match(hallJs, /"assets\/avatar\/poses\/pose_" \+ family \+ "_" \+ still \+ "\.png"/);
});

test("a new weekly-planner task lands on the day that is open", () => {
  const planner = readAsset("weekly_planner.js");
  assert.match(planner, /draftTasks\.push\([^;]*\);\s*let placed = '';\s*try \{ slots = core\.assign\(slots, id, selectedDay, start\);/);
});

test("the town clock hides behind the tour dialog", () => {
  assert.match(readAsset("town.css"), /\.town:has\(#townDialog:not\(\[hidden\]\)\) \.town-hud-clock \{ visibility: hidden; \}/);
});

test("buying furniture from the cabin leads back to the cabin", () => {
  const cabin = fs.readFileSync(path.resolve(__dirname, "../web_dashboard/cabin.html"), "utf8");
  assert.match(cabin, /href="operations\.html\?view=decor&amp;from=cabin">買家具</);
  const shop = readAsset("reward_shop.js");
  assert.match(shop, /fromCabin \? 'cabin\.html' : /);
  assert.match(shop, /'← 回小屋'/);
});

test("the wardrobe names each outfit the way onboarding and the App do", () => {
  const room = readAsset("scenes/dressing/dressing_room.js");
  assert.match(room, /const NAMES = \['星辰學徒', '星光魔導士', '星耀守護者', '星詠見習生'/);
  assert.match(room, /name\.textContent = NAMES\[index\];/);
});

// An iPhone on its side is 844 px wide: with an 860 px floor it got the
// portrait art cropped into a short strip (characters cut off, stars clipped).
test("phones in landscape get the landscape scene art", () => {
  for (const name of ["facility_scene.js", "cabin.js", "onboarding_scene.js", "landing.js"]) {
    assert.doesNotMatch(readAsset(name), />= 860 &&/, name);
  }
  assert.match(readAsset("scene_room.js"), /minWide = 560\)/);
});

test("room scenes fit a phone held sideways instead of running past the screen", () => {
  const room = readAsset("scene_room.js");
  assert.match(room, /const short = root\.innerHeight < 500 && current === 'wide';/);
  assert.match(room, /Math\.max\(short \? 200 : 360, root\.innerHeight - top\)/);
  assert.match(readAsset("facility_scene.css"), /@media \(orientation: landscape\) and \(max-height: 500px\) \{\s*\.facility-stage \{/);
});

test("cabin shows the whole room on a phone held sideways", () => {
  const css = readAsset("cabin.css");
  const block = css.split("/* phone on its side */")[1] || "";
  assert.match(block, /\.cabin-room \{ min-height: 0; \}/);
  assert.match(block, /\.cabin-stage\[data-layout="wide"\] \{ width: min\(100vw, calc\(\(100dvh - 58px\) \* 1\.5\)\); \}/);
  assert.match(block, /\.cabin-side \{ left: auto; right: 8px; top: 8px; bottom: auto; width: 240px;/);
});

test("section scenes and the focus timer fit a phone held sideways", () => {
  const sp = readAsset("section_pages.css").split("/* phone on its side */")[1] || "";
  assert.match(sp, /\.section-page-directory-title \{ padding-block: 4px; font-size: 20px; \}/);
  assert.match(sp, /\.section-page-scene > :is\(\.room-stage, \.facility-stage\) \{ height: calc\(100svh - 92px\) !important; \}/);
  const fd = readAsset("personal_focus_desk.css").split("/* phone on its side */")[1] || "";
  assert.match(fd, /\.room-stage\[data-layout="wide"\] \.room-float--focus \{ top: 8px; right: 8px; width: min\(340px, 44vw\); max-height: calc\(100% - 16px\); overflow: auto;/);
  assert.match(fd, /\.focus-presets \.button \{ padding: 4px !important; font-size: 12px; white-space: normal;/);
  assert.match(readAsset("journal_scene.css"), /@media \(orientation: landscape\) and \(max-height: 500px\) \{\s*body\[data-journal-scene\] \.facility-inline-scene \.facility-stage \{ height: calc\(100svh - 64px\); \}/);
  assert.match(fd, /\.room-float--focus \.focus-timer-container \{ min-height: 0 !important; padding: 0 !important; \}/);
  assert.match(fd, /\.focus-timer-container \.timer-display \{ font-size: 40px !important;/);
});

test("town keeps the map clear on a phone held sideways", () => {
  assert.match(readAsset("town_crowd.css"), /@media \(max-width: 560px\), \(orientation: landscape\) and \(max-height: 500px\) \{\n  \.town-crowd \{ width: auto;/);
  assert.match(readAsset("town.css"), /@media \(orientation: landscape\) and \(max-height: 500px\) \{\s*\.town-quest-tracker \{ display: none; \}/);
});

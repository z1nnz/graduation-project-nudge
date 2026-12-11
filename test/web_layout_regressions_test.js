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

test("a room's owner can find 刪除房間 on every room screen and lands back on the list", () => {
  const html = fs.readFileSync(path.resolve(__dirname, "../web_dashboard/rooms.html"), "utf8");
  const hud = html.slice(html.indexOf('<header class="w-hud">'), html.indexOf("</header>"));
  assert.match(hud, /<button type="button" class="room-hud-leave" data-room-leave hidden>離開房間<\/button>/);
  assert.equal((html.match(/data-room-leave/g) || []).length, 1);
  const app = readAsset("app.js");
  assert.match(app, /leaveButton\.textContent = activeWebRoom\?\.ownerId === firebase\.auth\(\)\.currentUser\?\.uid \? "刪除房間" : "離開房間";/);
  // The owner deletes the whole room for everyone through the room service.
  assert.match(app, /if \(activeWebRoom\.ownerId === userId\) \{\n    if \(!window\.confirm\(`確定刪除「\$\{roomName\}」？房內所有成員、聊天和歷程都會一起刪除，無法復原。`\)\) return;\n    await functions\.httpsCallable\("manageRoomLobby"\)\(\{ action: "delete", roomId: activeWebRoom\.id \}\);/);
  assert.match(app, /toast\("房間已刪除"\);/);
  assert.match(app, /toast\(decision\.mode === "close" \? "房間已關閉" : "已離開房間"\);\n  setTimeout\(\(\) => location\.assign\("rooms\.html"\), 900\);/);
  assert.match(readAsset("room-scene.css"), /body:not\(\[data-room-view="room"\]\) \.room-hud-leave \{ display: none !important; \}/);
});

test("dissolving or leaving a group uses the signed-in account, not a leftover demo id", () => {
  const app = readAsset("app.js");
  for (const id of ["webGroupLeaveBtn", "webGroupLeaveBtnPage"]) {
    const at = app.indexOf(`getElementById("${id}")?.addEventListener`);
    const handler = app.slice(at, at + 500);
    assert.match(handler, /const activeUserId = firebase\.auth\(\)\.currentUser\?\.uid;/, id);
    assert.match(handler, /toast\(isOwner \? "已解散團體" : "已退出團體"\)/, id);
  }
});

test("a club owner can close the club or withdraw a pending application", () => {
  const js = readAsset("clubs.js");
  assert.match(js, /get\("clubLeave"\)\.textContent = model\.manager \? "關閉社團" : "離開社團";/);
  assert.match(js, /openDialog\(event\.currentTarget, state\.manager \? "close" : "leave"\)/);
  assert.match(js, /else if \(item\.action === "close"\) \{ await ask\("close", \{clubId:item\.clubId\}\); state\.selected = state\.shown = null; get\("clubInterior"\)\.hidden = true; await load\(\); return; \}/);
  assert.match(js, /button\("撤回申請", \(\) => run\(async \(\) => \{ await ask\("close", \{ clubId:item\.id \}\); await load\(\); \}\)\)/);
  assert.match(js, /closed:"已關閉"/);
});

test("staff can remove reported content from the 檢舉審核 queue", () => {
  const js = readAsset("safety_center.js");
  assert.match(js, /removed: "已刪除內容"/);
  assert.match(js, /\["刪除違規內容", \(\) => window\.confirm\("刪除這則被檢舉的內容？暱稱與房名會改成中性名稱，訊息會顯示「訊息已移除」。"\) && settings\("takedown", \{ reportId: report\.id \}\)\]/);
  assert.match(js, /"safety\.report\.takedown": "違規內容已移除"/);
  assert.match(js, /if \(!queue\.reports\.length\) get\(lists\[3\]\)\.append\(item\("目前沒有待審核的檢舉。"\)\);/);
});

test("the 更多紀錄工具 toggle is a full-size tap target", () => {
  assert.match(readAsset("library_scene.css"), /\.library-more > summary \{ display: list-item; min-height: 44px; padding-top: 10px; cursor: pointer; \}/);
});

test("墨墨 stands inside the low 紀錄館 banner instead of being cut in half", () => {
  const css = readAsset("library_scene.css");
  assert.match(css, /#libraryDirectory \.facility-npc \{ top: auto; bottom: 0; min-width: 0; min-height: 0; height: 100%; align-content: end; \}/);
  assert.match(css, /#libraryDirectory \.facility-npc \.w-sprite \{ scale: 0\.8; \}/);
});

test("the 今日的一步 slip keeps its parchment over the scene art", () => {
  assert.match(readAsset("page_flow.css"), /:not\(\.dr-rack, \.cabin-toolbar, \.cabin-tray, \.ss-cabin, \.ss-fitting, \.arcade-game-bar, \.qbl-slip\)/);
});

test("the admin workbench links straight to 檢舉審核", () => {
  const html = fs.readFileSync(path.resolve(__dirname, "../web_dashboard/admin_dashboard.html"), "utf8");
  assert.match(html, /<a href="safety-center\.html#safetyReviewTitle">\s*<svg viewBox="0 0 24 24" aria-hidden="true"><use href="assets\/town_icons\.svg\?v=3#[a-z-]+"><\/use><\/svg>\s*<strong>檢舉審核<\/strong>/);
});

test("empty lists in the safety centre say so instead of showing nothing", () => {
  const js = readAsset("safety_center.js");
  assert.match(js, /const empty = \(list, text\) => \{ if \(!get\(list\)\.children\.length\) get\(list\)\.append\(item\(text\)\); \};/);
  assert.match(js, /empty\(lists\[0\], "沒有封鎖任何人。"\);/);
  assert.match(js, /empty\(lists\[1\], "你還沒有送出檢舉。"\);/);
  assert.match(js, /empty\(lists\[2\], "目前沒有和你有關的處理紀錄。"\);/);
});

test("a takedown record without a reason doesn't print undefined", () => {
  assert.match(readAsset("safety_center.js"), /item\(actionName\[action\.action\] \+ \(action\.reason \? " · " \+ action\.reason : ""\)\)/);
});

test("owner-only room tools stay hidden from members on the 房間成員 page", () => {
  assert.match(readAsset("room-scene.css"), /\.room-member-tools \[hidden\] \{ display: none !important; \}/);
});

test("each 檢舉審核 row says why it was reported and has no stray separator", () => {
  const js = readAsset("safety_center.js");
  assert.match(js, /const reasonName = \{ harassment: "騷擾", hate: "仇恨言論", spam: "垃圾訊息", privacy: "涉及隱私", other: "其他" \};/);
  assert.match(js, /item\(\[reportTypes\[report\.type\], "「" \+ report\.evidence \+ "」", reasonName\[report\.reason\], report\.details\]\.filter\(Boolean\)\.join\(" · "\), \[/);
});

test("the web app sends nobody's health or profile data to the old outside sync server", () => {
  const js = readAsset("app.js");
  assert.doesNotMatch(js, /onrender\.com/);
  assert.doesNotMatch(js, /api\/sync\//);
  assert.doesNotMatch(js, /syncToFlaskServer/);
  assert.doesNotMatch(js, /update3DPlanet/);
});

test("profile, role and group actions use the signed-in account, never the demo id", () => {
  const js = readAsset("app.js");
  assert.doesNotMatch(js, /\|\| "an_nudge"/);
  assert.doesNotMatch(js, /function injectUserSwitcher/);
  assert.match(js, /function signedInWebUid\(\) \{\s*return typeof firebase !== "undefined" \? firebase\.auth\(\)\.currentUser\?\.uid \|\| null : null;\s*\}/);
});

test("a link to a room that is gone never opens some other room instead", () => {
  assert.match(readAsset("app.js"), /\(isRoomIndex \|\| requestedRoomId \? null : rooms\[0\]\);/);
});

test("in phone landscape every cabin tool wraps into view instead of hiding past the edge", () => {
  assert.match(readAsset("cabin.css"), /@media \(orientation: landscape\) and \(max-height: 500px\) \{\s*\.cabin-tools \{ flex-wrap: wrap; overflow: visible; \}\s*\}/);
});

test("in short phone landscape scene people shrink with the art instead of covering it", () => {
  assert.match(readAsset("scene_room.js"), /const peopleScale = \(\) => Math\.max\(scale, root\.innerHeight < 500 && current === 'wide' \? 0\.6 : 0\.9\);/);
});

test("a pending room applicant only listens to their own member record until approved", () => {
  const js = readAsset("app.js");
  assert.match(js, /const ownMemberSub = memberRef\.doc\(userId\)\.onSnapshot\(own => \{/);
  assert.match(js, /if \(approved && !fullMemberSub\) fullMemberSub = memberRef\.onSnapshot\(snapshot => onMembers\(snapshot\.docs\), onMembersLost\);/);
  assert.match(js, /webRoomMemberSub = \(\) => \{ ownMemberSub\(\); fullMemberSub\?\.\(\); \};/);
});
test("room rules only show the member list and voice calls to approved members", () => {
  const rules = fs.readFileSync(path.resolve(__dirname, "../firestore.rules"), "utf8");
  assert.match(rules, /allow read: if isRoomParticipant\(\)\s*&& \(memberId == request\.auth\.uid \|\| isApprovedRoomParticipant\(\)\);/);
  assert.match(rules, /match \/calls\/\{callUserId\} \{\s*allow read: if isApprovedRoomParticipant\(\);\s*allow write: if isApprovedRoomParticipant\(\)/);
});

test("the room owner can approve or turn down each join request from the lobby", () => {
  const js = readAsset("room_lobby.js");
  assert.match(js, /approve\.textContent = "核准";/);
  assert.match(js, /reject\.textContent = "婉拒";/);
  assert.match(js, /await call\("decide", \{ roomId: room\.id, memberId: application\.memberId, approve \}\);/);
});

test("club and group-event rooms do not offer 移交房主, which the rules refuse for them", () => {
  const js = readAsset("app.js");
  assert.match(js, /const canTransferRoom = !activeWebRoom\?\.clubScopeId && !activeWebRoom\?\.guildGroupId;/);
  assert.match(js, /\$\{member\.approvalStatus === "approved" && canTransferRoom\s*\?/);
});

test("group invites are checked per group and cannot be sent twice by double-tapping", () => {
  const js = readAsset("app.js");
  const body = js.slice(js.indexOf("async function sendWebGroupRequest"), js.indexOf("function approveWebGroupRequest"));
  assert.match(body, /\.where\("groupId", "==", groupId\)/);
  assert.match(body, /if \(webGroupInviteSending\) return;/);
  assert.match(body, /finally \{\s*webGroupInviteSending = false;/);
  assert.match(body, /toast\("發送邀請失敗，請再試一次"\)/);
});

test("the planet task list redraws when the last task is deleted and lists every task", () => {
  const js = readAsset("app.js");
  assert.doesNotMatch(js, /tasks\.slice\(0, 36\)\.forEach/);
  const bind = js.slice(js.indexOf("window.bindFirestoreMissions = function"), js.indexOf("window.bindFirestoreMissions = function") + 600);
  assert.match(bind, /if \(!tasks\.length\) list\.innerHTML = '<li class="mission-empty">/);
  assert.match(js, /\/\/ Redraw every time[^\n]*\n\s*if \(document\.body\.dataset\.page === "planet" && typeof window\.bindFirestoreMissions === 'function'\) \{\s*window\.bindFirestoreMissions\(tasks\);/);
  assert.match(js, /if \(chipZero\) \{ chipZero\.dataset\.count = 0; chipZero\.textContent = "0%"; \}/);
});

test("quick task toggles follow the latest choice and a refused save is reported", () => {
  const js = readAsset("app.js");
  assert.match(js, /const webTaskIntent = new Map\(\);/);
  assert.match(js, /const effectiveDone = webTaskIntent\.has\(taskId\) \? webTaskIntent\.get\(taskId\) : wasDone;/);
  assert.match(js, /if \(!selectedTask \|\| effectiveDone === isChecked\) \{ e\.target\.disabled = false; return; \}/);
  assert.match(js, /if \(report\.permanentlyRejected\) \{\s*webTaskIntent\.clear\(\);\s*toast\("有任務沒有同步成功/);
});

test("deleting a weekly family review asks first", () => {
  const js = readAsset("family_garden.js");
  assert.match(js, /remove\.addEventListener\("click", \(\) => \{\s*if \(!window\.confirm\("確定要刪除這週的回顧嗎？刪除後無法復原。"\)\) return;/);
});
test("the exchange journal picker is locked while a journal loads", () => {
  const js = readAsset("exchange_journal.js");
  assert.match(js, /books\.disabled = true;/);
  assert.match(js, /finally \{ if \(busy === ticket\) \{ busy = null; books\.disabled = false; \} \}/);
});

test("a profile link to a missing account says so instead of loading forever", () => {
  const js = readAsset("app.js");
  assert.match(js, /function showMissingWebProfile\(reason\)/);
  assert.match(js, /if \(snap\.exists\) \{[\s\S]{0,200}\} else showMissingWebProfile\("這張名片已不存在，可能帳號已刪除或連結有誤。"\);\s*\}\)\.catch\(\(\) => showMissingWebProfile\("暫時讀不到這張名片，請稍後再試。"\)\);/);
  assert.match(js, /if \(!snap\.empty\) \{[\s\S]{0,260}\} else showMissingWebProfile\("找不到這個 Nudge ID 的名片。"\);\s*\}\)\.catch\(\(\) => showMissingWebProfile\("暫時讀不到這張名片，請稍後再試。"\)\);/);
});

test("parents see their scheduled letters with a cancel button", () => {
  const html = fs.readFileSync(path.resolve(__dirname, "../web_dashboard/family-courtyard.html"), "utf8");
  assert.match(html, /<ul data-garden-scheduled aria-label="已排程的鼓勵信"><\/ul>/);
  const js = readAsset("family_garden.js");
  assert.match(js, /cancel\.textContent = "取消這封";/);
  assert.match(js, /update\("cancelLetter", \{ letterId: item\.id \}, "已取消這封信，不會寄出。"\)/);
});

test("the weekly planner explains why a task was not added", () => {
  const js = readAsset("weekly_planner.js");
  assert.match(js, /if \(!title\) \{ setStatus\('請先輸入任務名稱。', 'error'\); input\.focus\(\); return; \}/);
  assert.match(js, /if \(!user \|\| user\.isAnonymous\) \{ setStatus\('請先登入再新增任務。', 'error'\); return; \}/);
});

test("the group role line only shows when there is a group", () => {
  const js = readAsset("app.js");
  assert.match(js, /role\.hidden = !activeWebGroup;/);
  assert.doesNotMatch(js, /"等待正式團體"/);
});

test("the home page offers 進入小鎮 instead of 登入 to someone already signed in", () => {
  const js = readAsset("landing.js");
  assert.match(js, /if \(root\.localStorage\?\.getItem\("nudgeActiveDemoUserId"\)\) \{\s*go\.textContent = "進入小鎮";\s*go\.href = "town\.html";/);
});

test("the focus desk starts a web focus round; the App link is only a secondary option", () => {
  const html = fs.readFileSync(path.resolve(__dirname, "../web_dashboard/focus-desk.html"), "utf8");
  assert.match(html, /<a class="desk-action" href="personal-focus\.html">在網頁開始專注<\/a>/);
  assert.match(html, /<a class="desk-hint-link" href="nudge:\/\/open\/focus">在 App 開啟<\/a>/);
});

test("the mailbox drops the signed-out placeholder once signed in", () => {
  assert.match(readAsset("mailbox.js"), /\} else \{\s*\/\/ Signed in with no letter open[^\n]*\n\s*detail\.innerHTML = '<p>從信件櫃挑一封信來讀。<\/p>';/);
});

test("members can report a group name from the group hall", () => {
  const html = fs.readFileSync(path.resolve(__dirname, "../web_dashboard/group-hall.html"), "utf8");
  assert.match(html, /<button type="button" class="w-btn" data-safety-group-name hidden>檢舉團體名稱<\/button>/);
  const js = readAsset("safety_ui.js");
  assert.match(js, /if \(control\.hasAttribute\("data-safety-group-name"\)\) report\(control, "groupName", groupId\);/);
  assert.match(js, /const nameControl = document\.querySelector\("\[data-safety-group-name\]"\);\s*if \(nameControl\) nameControl\.hidden = !id;/);
  assert.match(readAsset("safety_center.js"), /groupName: "團體名稱"/);
});

test("arcade games use half-step scaling on phones so they are not stuck at native size", () => {
  const js = readAsset("arcade.js");
  const body = js.slice(js.indexOf("function fitScale"), js.indexOf("function applyHallScale"));
  const fitScale = new Function(body + "; return fitScale;")();
  assert.equal(fitScale(180, 320, 340, 600), 1.5);
  assert.equal(fitScale(320, 180, 700, 500), 2);
  assert.equal(fitScale(320, 180, 300, 500), 1);
});

test("toasts never show raw English server errors", () => {
  const js = readAsset("app.js");
  const body = js.slice(js.indexOf("function readableToastText"), js.indexOf("function toast(message)"));
  const readable = new Function(body + "; return readableToastText;")();
  assert.equal(readable("Room is unavailable."), "操作沒有完成，請稍後再試。");
  assert.equal(readable("Firebase: Missing or insufficient permissions. (permission-denied)"), "操作沒有完成，請稍後再試。");
  assert.equal(readable("INTERNAL"), "操作沒有完成，請稍後再試。");
  assert.equal(readable("房主移交失敗"), "房主移交失敗");
  assert.equal(readable("今天已經打過卡了 (1/1)"), "今天已經打過卡了 (1/1)");
  assert.equal(readable(""), "");
});

test("the friend page drops everything from the previous account when the account changes", () => {
  const html = fs.readFileSync(path.resolve(__dirname, "../web_dashboard/friend.html"), "utf8");
  assert.match(html, /const authUser = [^\n]+\n\s*\/\/ A different account[^\n]*\n\s*if \(friendSystemInitializedFor && friendSystemInitializedFor !== authUser\?\.uid\) \{\s*clearFriendSystemListeners\(\);\s*location\.reload\(\);\s*return;\s*\}/);
});

test("every sign-out path revokes this browser's push for the old account first", () => {
  const js = readAsset("app.js");
  assert.match(js, /window\.NudgeSignOut = async function signOutWithPush\(\) \{/);
  assert.match(js, /revokeWebPush\.then\(\(\) => auth\.signOut\(\)\)|await window\.NudgeSignOut\(\)/);
  assert.match(readAsset("town_gate_auth.js"), /await \(root\.NudgeSignOut \? root\.NudgeSignOut\(\) : auth\.signOut\(\)\);/);
});

test("queued activity resends when the connection returns, and is cleared when deletion is requested", () => {
  const js = readAsset("app.js");
  assert.match(js, /window\.addEventListener\("online", resendQueuedActivity\);/);
  assert.match(js, /document\.addEventListener\("visibilitychange", \(\) => \{ if \(!document\.hidden\) resendQueuedActivity\(\); \}\);/);
  assert.match(js, /"request_account_deletion",[\s\S]{0,200}\(await ensureWebActivityLedgerOutbox\(\)\)\.forgetActor\(deletingUid\);/);
});

test("a shop purchase answer that arrives after switching accounts is ignored", () => {
  const js = readAsset("reward_shop.js");
  assert.match(js, /const own = generation;\s*const stillMine = \(\) => own === generation;/);
  assert.match(js, /if \(!stillMine\(\)\) return;\s*if \(!core\.validPurchaseResult/);
  assert.match(js, /state\.notes\.clear\(\);\s*state\.inFlight\.clear\(\);/);
  const core = require("../web_dashboard/assets/reward_shop_core.js");
  const flight = core.createInFlight();
  flight.start("a"); flight.clear();
  assert.equal(flight.has("a"), false);
});

test("arcade tickets are read from the ticket window, not just the latest 10 receipts", () => {
  assert.match(readAsset("arcade.js"), /\.where\('verifiedAt', '>=', new Date\(Date\.now\(\) - core\.TICKET_WINDOW_MS\)\.toISOString\(\)\)\s*\.orderBy\('verifiedAt', 'desc'\)\.limit\(50\)/);
});

test("hitting the daily report limit explains itself", () => {
  assert.match(readAsset("safety_ui.js"), /endsWith\("resource-exhausted"\)\s*\? "今天的檢舉次數已達上限/);
});

test("the installed app shows its own offline page, network first, nothing else cached", () => {
  const sw = fs.readFileSync(path.resolve(__dirname, "../web_dashboard/web_push_sw.js"), "utf8");
  assert.match(sw, /if \(event\.request\.mode !== "navigate"\) return;/);
  assert.match(sw, /event\.respondWith\(fetch\(event\.request\)\.catch\(/);
  assert.match(sw, /cache\.add\(OFFLINE_PAGE\)\)\.catch\(\(\) => \{\}\)/);
  assert.ok(fs.existsSync(path.resolve(__dirname, "../web_dashboard/offline.html")));
  assert.match(readAsset("app.js"), /navigator\.serviceWorker\.register\("\.\/web_push_sw\.js"\)/);
});

test("images uploaded for a product are removed again when publishing fails", () => {
  const html = fs.readFileSync(path.resolve(__dirname, "../web_dashboard/admin_dashboard.html"), "utf8");
  assert.match(html, /catalogUploadsThisAttempt\.push\(snapshot\.ref\);/);
  assert.match(html, /\} catch \(error\) \{\s*await discardCatalogUploads\(\);\s*alert\('上架失敗：'/);
  const rules = fs.readFileSync(path.resolve(__dirname, "../storage.rules"), "utf8");
  assert.match(rules, /match \/catalog\/\{allPaths=\*\*\} \{[\s\S]*?allow delete: if isStaff\(\);/);
});

test("the focus page says up front that an offline start earns no reward, and shows whether it did", () => {
  const html = fs.readFileSync(path.resolve(__dirname, "../web_dashboard/personal-focus.html"), "utf8");
  assert.match(html, /if \(!navigator\.onLine && !isResume\) \{\s*status\.textContent = '目前離線：這一輪會記錄下來，但要連線時開始的專注才會發獎勵。';/);
  assert.match(html, /const rewarded = snapshot\.docs\.some\(doc => doc\.data\(\)\.rewardIssued === true\);/);
  assert.match(html, /rewarded \? '✓ 這次專注已記錄，獎勵已發放。' : '✓ 這次專注已記錄。這一輪沒有獎勵（離線開始或今日獎勵已滿）。'/);
});

test("two tabs cannot send the same family or group invite twice, and a second family link is refused", () => {
  const app = fs.readFileSync(path.resolve(__dirname, "../web_dashboard/assets/app.js"), "utf8");
  assert.match(app, /function withInviteLock\(key, work\) \{[\s\S]*?navigator\.locks\.request\(key, work\)/);
  assert.match(app, /return withInviteLock\(`nudge-family-invite:\$\{activeUserId\}:\$\{receiverId\}`, \(\) => db\.collection\("guardian_requests"\)/);
  assert.match(app, /await withInviteLock\(`nudge-group-invite:\$\{groupId\}:\$\{receiverId\}`, async \(\) => \{/);
  assert.match(app, /function approveWebGuardianRequest\(requestId\) \{[\s\S]*?alreadyLinked[\s\S]*?status: "declined"[\s\S]*?你們已經有有效的家庭連結/);
});

test("a room message that lands late only clears the text it sent, not what was typed since", () => {
  const app = fs.readFileSync(path.resolve(__dirname, "../web_dashboard/assets/app.js"), "utf8");
  assert.match(app, /const sent = input\?\.value \|\| "";\s*sendWebRoomMessageOnce\(sent, "text", \(\) => \{\s*if \(input && input\.value === sent\) input\.value = "";\s*else if \(input && input\.value\.startsWith\(sent\)\) input\.value = input\.value\.slice\(sent\.length\)\.trimStart\(\);/);
});

test("the child's weekly report chart has its own canvas the parent's own data never draws on", () => {
  const html = fs.readFileSync(path.resolve(__dirname, "../web_dashboard/guardian-report.html"), "utf8");
  const app = fs.readFileSync(path.resolve(__dirname, "../web_dashboard/assets/app.js"), "utf8");
  assert.match(html, /<canvas id="childTrendChart" aria-label="孩子同意分享的每日自律分數"><\/canvas>/);
  assert.doesNotMatch(html, /id="sleepChart"/);
  assert.match(app, /const chart = document\.querySelector\("#childTrendChart"\);/);
});

test("group and family forms keep what was typed when the scene redraws, and send what was typed", () => {
  const js = fs.readFileSync(path.resolve(__dirname, "../web_dashboard/assets/family_group_scenes.js"), "utf8");
  assert.match(js, /const title = \$\("\[data-group-schedule-title\]"\)\.value, meta = \$\("\[data-group-schedule-meta\]"\)\.value;\s*run\(async \(\) => \{ await proposeSchedule\(title, meta\);/);
  assert.match(js, /function keepDrafts\(host, draw\) \{/);
  assert.match(js, /keepDrafts\(host, \(\) => \{\s*host\.innerHTML = denied/);
});

test("calendar cards, notices and status messages use the dark ink on parchment", () => {
  const css = fs.readFileSync(path.resolve(__dirname, "../web_dashboard/assets/guild_calendar.css"), "utf8");
  assert.match(css, /\.guild-calendar \.guild-calendar-card p,\s*\.guild-calendar \.guild-calendar-card time,\s*\.guild-calendar \.guild-calendar-notices,\s*\.guild-calendar \[data-guild-status\] \{ color: var\(--w-ink-dark\); \}/);
  assert.doesNotMatch(css, /color: var\(--w-ink\);/);
});

test("group names stop at 40 characters before anything is sent", () => {
  const app = fs.readFileSync(path.resolve(__dirname, "../web_dashboard/assets/app.js"), "utf8");
  const page = fs.readFileSync(path.resolve(__dirname, "../web_dashboard/groups-link.html"), "utf8");
  assert.match(app, /if \(!normalizedName\) throw new Error\("團體名稱不可空白"\);\s*if \(normalizedName\.length > 40\) throw new Error\("團體名稱最多 40 字"\);/);
  assert.match(app, /<input type="text" id="webGroupNameInput" class="web-binding-input" maxlength="40"/);
  assert.match(page, /<input type="text" id="webGroupNameInput" maxlength="40"/);
});

test("Tab and Shift+Tab stay inside an open town building panel", () => {
  const js = fs.readFileSync(path.resolve(__dirname, "../web_dashboard/assets/town.js"), "utf8");
  assert.match(js, /if \(state\.panel\) \{\s*if \(key === 'escape'\) \{ event\.preventDefault\(\); closePanel\(\); \}\s*else if \(key === 'tab'\) trapPanelFocus\(event\);\s*return;\s*\}/);
  assert.match(js, /function trapPanelFocus\(event\) \{[\s\S]*?event\.shiftKey[\s\S]*?last\.focus\(\{ preventScroll: true \}\)[\s\S]*?first\.focus\(\{ preventScroll: true \}\)/);
});

test("turning on the system reduce-motion setting while the town is open updates the town", () => {
  const js = fs.readFileSync(path.resolve(__dirname, "../web_dashboard/assets/town_hud.js"), "utf8");
  assert.match(js, /const motionQuery = root\.matchMedia\?\.\('\(prefers-reduced-motion: reduce\)'\);\s*let mediaReduced = motionQuery\?\.matches \|\| false;/);
  assert.match(js, /motionQuery\?\.addEventListener\?\.\('change', event => \{ mediaReduced = event\.matches; applyPrefs\(\); \}\);/);
});

test("town settings fit and scroll on short landscape screens", () => {
  const css = fs.readFileSync(path.resolve(__dirname, "../web_dashboard/assets/town.css"), "utf8");
  assert.match(css, /\.town-settings \{[^}]*max-height: calc\(100dvh - 80px - 14px - env\(safe-area-inset-bottom\)\); overflow-y: auto; overscroll-behavior: contain;/);
  assert.match(css, /@media \(max-height: 420px\) \{ \.town-settings \{ top: max\(8px, env\(safe-area-inset-top\)\); max-height: calc\(100dvh - 16px\); \} \}/);
});

test("the home page 3D town waits for an idle moment and stays a picture on data saver or slow networks", () => {
  const js = fs.readFileSync(path.resolve(__dirname, "../web_dashboard/assets/landing_town.js"), "utf8");
  assert.match(js, /function lightweight\(\) \{\s*const connection = navigator\.connection;\s*return connection\?\.saveData === true \|\| \/\(\^\|-\)\[23\]g\$\/\.test\(connection\?\.effectiveType \|\| ''\);\s*\}/);
  assert.match(js, /function startWhenIdle\(\) \{\s*if \(lightweight\(\)\) return;/);
  assert.match(js, /if \(inView\) startWhenIdle\(\);\s*else world\?\.pause\(\);/);
});

test("the postcard reuses the WebP town map the town already loaded", () => {
  const js = fs.readFileSync(path.resolve(__dirname, "../web_dashboard/assets/town_crowd.js"), "utf8");
  assert.match(js, /root\.NudgeTownImage\.load\(state\.map, 'assets\/town\/town_map\.jpg', draw\)/);
  assert.doesNotMatch(js, /src: 'assets\/town\/town_map\.jpg'/);
});

test("the town map does not start family, group, privacy-request or notification-setting listeners", () => {
  const app = fs.readFileSync(path.resolve(__dirname, "../web_dashboard/assets/app.js"), "utf8");
  assert.match(app, /const townMap = document\.body\.dataset\.page === "town";\s*if \(!townMap\) \{\s*listenToWebRelationshipMemberships\(userId\);\s*listenToFamilyLink\(userId\);\s*\}\s*listenToWebDisciplineIdentity\(userId\);/);
  assert.match(app, /listenToWebPrivacyConsent\(loggedInUid\);\s*if \(document\.body\.dataset\.page !== "town"\) \{\s*listenToWebPrivacyDataRequests\(loggedInUid\);\s*listenToWebNotificationPreferences\(loggedInUid\);\s*\}/);
});

test("on phones, typing boxes are at least 16px so iPhone Safari does not zoom in", () => {
  for (const file of ["world_ui.css", "styles.css"]) {
    const css = fs.readFileSync(path.resolve(__dirname, "../web_dashboard/assets/" + file), "utf8");
    assert.match(css, /@media \(max-width: 760px\) \{\s*input:not\(\[type="checkbox"\]\):not\(\[type="radio"\]\):not\(\[type="range"\]\), select, textarea \{ font-size: max\(16px, 1em\); \}\s*\}/, file);
  }
});

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const read = f => fs.readFileSync(path.resolve(__dirname, "../web_dashboard", f), "utf8");

test("the top-left identity opens an account panel", () => {
  const html = read("town.html");
  assert.match(html, /<button id="townAccountToggle"[^>]*aria-controls="townAccount"[^>]*aria-expanded="false"/);
  const panel = html.slice(html.indexOf('id="townAccount"'), html.indexOf("</section>", html.indexOf('id="townAccount"')));
  assert.match(panel, /role="dialog"/);
  assert.match(panel, /id="townAccountBio"/);
  assert.match(panel, /href="profile.html"[^>]*>[^<]*自我介紹/);
  assert.match(panel, /href="privacy.html"/);
  assert.match(panel, /id="townAccountSignOut"[^>]*>登出</);
  assert.match(panel, /id="townAccountSignIn"[^>]*href="login.html/);
});

test("signing out from the town asks first and uses the shared sign-out", () => {
  const js = read("assets/town_hud.js");
  assert.match(js, /confirm\('確定要登出嗎/);
  assert.match(js, /el\('townAccountSignOut'\)\.addEventListener\('click', signOut\)/);
  assert.match(js, /el\('townAccountSignOut'\)\.addEventListener\('click', signOut\)/);
  assert.match(js, /NudgeSignOut\(\)/);
  assert.match(js, /data\?\.signature/);
  assert.match(js, /!el\('townAccount'\)\.hidden\)[^\n]*toggleAccount\(false\)/);
});

test("the character does not walk while the account panel is open", () => {
  const js = read("assets/town.js");
  const blocks = js.match(/!els\('townSettings'\)\.hidden \|\| !els\('townAccount'\)\.hidden/g) || [];
  assert.ok(blocks.length >= 3, `found ${blocks.length}`);
  assert.match(js, /els\('townSettings'\)\.hidden && els\('townAccount'\)\.hidden && els\('townEmoteWheel'\)\.hidden/);
});

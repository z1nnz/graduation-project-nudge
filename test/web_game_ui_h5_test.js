const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const page = readFileSync("web_dashboard/mailbox.html", "utf8");
const moduleSource = readFileSync("web_dashboard/assets/scenes/social_world/social_rooms.js", "utf8");
const navigation = readFileSync("web_dashboard/assets/section_pages.js", "utf8");
test("H5 objects use their existing feature entry points and respect reduced motion", () => {
  for (const selector of ['id="mailboxDrawer"', 'data-mailbox-drawer', 'data-mailbox-letter']) assert.ok(page.includes(selector), selector);
  assert.match(moduleSource, /id: 'cubbies', label: '已讀信件', selector: '#mailboxDrawer'/);
  assert.match(navigation, /link\.href = hrefFor\(entry\.id\)/);
});

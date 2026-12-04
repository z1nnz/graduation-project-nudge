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

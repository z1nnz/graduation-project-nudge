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

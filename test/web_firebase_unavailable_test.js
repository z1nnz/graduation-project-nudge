const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const app = fs
  .readFileSync(path.resolve(__dirname, "../web_dashboard/assets/app.js"), "utf8")
  .replace(/\r\n/g, "\n");

test("all unavailable Firebase startup branches publish the persistent failure event", () => {
  assert.match(app, /catch \(error\) \{\s*reportFirebaseUnavailable\(error\)/);
  assert.match(app, /reportFirebaseUnavailable\(new Error\("Firebase SDK not loaded"\)\)/);
  assert.match(app, /\.catch\(reportFirebaseUnavailable\)/);
  const report = app.slice(app.indexOf("function reportFirebaseUnavailable"), app.indexOf("function startListeningToFirestoreData"));
  assert.match(report, /toast\(FIREBASE_UNAVAILABLE_MESSAGE\)/);
  assert.match(report, /new Event\("firebase-unavailable"\)/);

  const planner = fs.readFileSync(path.resolve(__dirname, "../web_dashboard/assets/weekly_planner.js"), "utf8");
  const page = fs.readFileSync(path.resolve(__dirname, "../web_dashboard/weekly-planner.html"), "utf8");
  assert.match(planner, /addEventListener\("firebase-unavailable"/);
  assert.match(planner, /setStatus\("暫時無法連線，請檢查網路後重試。", "error"\)/);
  assert.match(planner, /retryConnection\.hidden = !unavailable/);
  assert.match(planner, /root\.location\.reload\(\)/);
  assert.match(page, /id="plannerRetryConnection"/);
});

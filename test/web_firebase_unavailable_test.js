const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const app = fs
  .readFileSync(path.resolve(__dirname, "../web_dashboard/assets/app.js"), "utf8")
  .replace(/\r\n/g, "\n");

test("a failed Firebase SDK load or init tells the user instead of failing silently", () => {
  assert.match(app, /const FIREBASE_UNAVAILABLE_MESSAGE = "[^"]*重新整理[^"]*";/);
  const sdkFailure = app.slice(app.indexOf('console.warn("Firebase SDK loading failed:"'));
  assert.match(sdkFailure.slice(0, 200), /toast\(FIREBASE_UNAVAILABLE_MESSAGE\);\s*document\.dispatchEvent\(new Event\('firebase-ready'\)\)/);
  const initFailure = app.slice(app.indexOf('console.warn("Firebase initialization failed, falling back to mock data: "'));
  assert.match(initFailure.slice(0, 200), /toast\(FIREBASE_UNAVAILABLE_MESSAGE\);\s*startListeningToFirestoreData\(\)/);
});

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = relativePath =>
  fs.readFileSync(path.join(root, relativePath), "utf8").replace(/\r\n/g, "\n");
const app = read("web_dashboard/assets/app.js");
const server = read("web_dashboard/server.py");
const chatServer = read("web_dashboard/ai_chat.py");

function assistantSource() {
  const start = app.indexOf("function injectAINavigator(");
  assert.notEqual(start, -1, "injectAINavigator must exist");
  const end = app.indexOf("\n}\n", start);
  return app.slice(start, end + 2);
}

test("the Web assistant sends a signed-in question, not its own prompt", () => {
  const source = assistantSource();
  assert.doesNotMatch(source, /systemInstruction/);
  assert.doesNotMatch(source, /contents:\s*\[/);
  assert.match(source, /getIdToken\(\)/);
  assert.match(source, /Authorization: `Bearer \$\{idToken\}`/);
  assert.match(source, /JSON\.stringify\(\{ message: text\.slice\(0, 300\), tasks, summaries \}\)/);
  assert.match(source, /hostname\.endsWith\("github\.io"\)\s*\n\s*\? SYNC_SERVER_URL/);
});

test("model output stays text and every action waits for a click", () => {
  const source = assistantSource();
  assert.doesNotMatch(source, /innerHTML\s*=\s*reply/);
  assert.match(source, /loadingMsg\.textContent = reply\.trim\(\)/);
  assert.doesNotMatch(source, /setTimeout\(\(\) => \{\s*window\.location\.href/);
  assert.match(
    source,
    /appendActionConfirm\(loadingMsg, `前往 \$\{navigateTo\}`, \(\) => \{\s*window\.location\.href = navigateTo;/,
  );
  assert.match(source, /appendActionConfirm\(loadingMsg, `新增任務/);
  assert.match(source, /appendActionConfirm\(loadingMsg, `完成任務/);
});

test("the chat proxy owns its prompt, needs sign-in and only trusts Nudge sites", () => {
  assert.doesNotMatch(server, /@app\.route\('\/api\/chat'/);
  assert.match(server, /r"\/api\/chat": \{"origins": ai_chat\.ALLOWED_ORIGINS\}/);
  assert.match(server, /app\.register_blueprint\(ai_chat\.blueprint\)/);
  assert.match(chatServer, /verify_firebase_token\(/);
  assert.match(chatServer, /"systemInstruction": \{"parts": \[\{"text": SYSTEM_PROMPT\}\]\}/);
  assert.doesNotMatch(chatServer, /data=request\.data/);
  assert.doesNotMatch(chatServer, /\?key=/);
});

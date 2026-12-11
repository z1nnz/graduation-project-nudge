const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const app = fs
  .readFileSync(path.join(root, "web_dashboard/assets/app.js"), "utf8")
  .replace(/\r\n/g, "\n");

function bindMissionsSource() {
  const start = app.indexOf("window.bindMissions = function");
  assert.notEqual(start, -1, "bindMissions must exist");
  const end = app.indexOf("\n};\n", start);
  return app.slice(start, end + 3);
}

function fakeSpan() {
  return {
    textContent: "",
    children: [],
    set innerHTML(_) {
      throw new Error("task text must not be parsed as HTML");
    },
    replaceChildren(...nodes) {
      this.children = nodes;
      this.textContent = nodes.map(node => node.textContent || "").join("");
    },
    appendChild(node) {
      this.children.push(node);
    },
  };
}

function runBindMissions(tasks) {
  const spans = [];
  const buttons = [];
  let listHtml = "";
  const list = {
    get innerHTML() {
      return listHtml;
    },
    set innerHTML(value) {
      listHtml = value;
    },
    querySelectorAll(selector) {
      assert.equal(selector, ".mission-item > label > span");
      const count = (listHtml.match(/<li class="mission-item"/g) || []).length;
      while (spans.length < count) spans.push(fakeSpan());
      return spans.slice(0, count);
    },
  };
  const element = () => ({
    style: {},
    className: "",
    innerHTML: "",
    textContent: "",
    appendChild() {},
  });
  const document = {
    getElementById: id => (id === "dynamicMissionList" ? list : null),
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: element,
  };
  const $$ = selector => {
    if (selector !== ".micro-split-btn") return [];
    return spans.map((span, index) => {
      const button = {
        style: {},
        listeners: {},
        addEventListener(type, handler) {
          this.listeners[type] = handler;
        },
        closest: () => ({ querySelector: () => span, dataset: { id: String(index) } }),
      };
      buttons.push(button);
      return button;
    });
  };
  const store = { nudge_tasks: JSON.stringify(tasks) };
  const context = {
    window: {},
    document,
    $$,
    $: () => null,
    console,
    setTimeout: () => 0,
    setInterval: () => 0,
    clearInterval() {},
    localStorage: {
      getItem: key => (key in store ? store[key] : null),
      setItem: (key, value) => {
        store[key] = String(value);
      },
    },
  };
  vm.runInNewContext(bindMissionsSource(), context);
  context.window.bindMissions();
  return { listHtml, spans, buttons };
}

const hostile = '<img src=x onerror="window.pwned=1">期末報告 & <b>讀書</b>';

test("planet mission titles render as literal text, not HTML", () => {
  const { listHtml, spans } = runBindMissions([hostile, "完成 2 小時讀書"]);
  assert.equal(listHtml.includes("<img"), false);
  assert.equal(listHtml.includes("<b>讀書"), false);
  assert.equal(spans.length, 2);
  assert.equal(spans[0].textContent, hostile);
  assert.equal(spans[1].textContent, "完成 2 小時讀書");
  // The original structure and controls stay in place.
  assert.match(listHtml, /class="mission-check" data-satellite="s1" data-task-type="skyscraper"/);
  assert.match(listHtml, /micro-split-btn/);
  assert.match(listHtml, /sos-btn/);
});

test("micro split keeps the title as text inside a strong element", () => {
  const { spans, buttons } = runBindMissions([hostile]);
  const target = buttons[0];
  target.listeners.click({ target });
  const [strong, steps] = spans[0].children;
  assert.equal(strong.textContent, hostile);
  assert.equal(steps.className, "micro-steps");
  assert.equal(target.style.display, "none");
});

test("every mission is listed, even past the 36 planet slots", () => {
  const many = Array.from({ length: 40 }, (_, i) => `任務 ${i}`);
  const { spans } = runBindMissions(many);
  assert.equal(spans.length, 40);
  assert.equal(spans[39].textContent, "任務 39");
});

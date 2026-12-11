const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

// A forgiving fake element: enough DOM for clubs.js to run.
function fakeElement(tag = "div") {
  const listeners = {};
  const el = {
    tagName: tag.toUpperCase(), hidden: false, disabled: false, inert: false, checked: false,
    textContent: "", className: "", value: "", children: [], dataset: {}, isConnected: true, open: false,
    childElementCount: 0,
    append(...nodes) { el.children.push(...nodes); el.childElementCount = el.children.length; },
    replaceChildren(...nodes) { el.children = nodes; el.childElementCount = nodes.length; },
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    dispatch(type, event = {}) { (listeners[type] || []).forEach(fn => fn({ preventDefault() {}, currentTarget: el, ...event })); },
    querySelector() { return el._button ||= fakeElement("button"); },
    focus() {}, reset() {}, showModal() { el.open = true; }, close() { el.open = false; },
    add() {},
  };
  el.elements = new Proxy({}, { get: (t, k) => (t[k] ||= fakeElement("input")) });
  return el;
}

function load(callable) {
  const byId = {};
  const document = {
    getElementById: id => (byId[id] ||= fakeElement()),
    createElement: tag => fakeElement(tag),
    addEventListener() {},
  };
  let authListener;
  const context = {
    document, console,
    Image: function () { return fakeElement("img"); },
    Option: function () { return {}; },
    location: { assign() {} },
    functions: { httpsCallable: name => input => callable(name, input) },
    firebase: { apps: [1], auth: () => ({ onAuthStateChanged: fn => { authListener = fn; } }) },
  };
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname, "../web_dashboard/assets/clubs.js"), "utf8"), context);
  return { byId, signIn: uid => authListener({ uid }) };
}

const tick = () => new Promise(resolve => setImmediate(resolve));
const club = (id, name) => ({ id, name, introduction: "", emblem: "book" });
const view = () => ({ joined: true, public: false, manager: false, hasRoom: false, members: [], posts: [],
  challenge: { title: "t", participants: 0, completed: 0, joined: false } });

test("clicking another club while one loads opens it next, and posts go to the club on screen", async () => {
  const calls = [];
  let releaseView;
  const page = load((name, input) => {
    calls.push(input);
    if (input.action === "directory") return Promise.resolve({ data: { clubs: [club("A", "社團A"), club("B", "社團B")], requests: [], review: [] } });
    if (input.action === "view" && input.clubId === "A" && !releaseView) return new Promise(r => { releaseView = () => r({ data: view() }); });
    return Promise.resolve({ data: view() });
  });
  page.signIn("u1");
  await tick(); await tick();
  const cards = page.byId.clubDirectory.children;
  const openButton = card => card.children[3].children[0];
  openButton(cards[0]).dispatch("click");   // open A; its view is slow
  await tick();
  openButton(cards[1]).dispatch("click");   // click B before A has loaded
  releaseView();
  await tick(); await tick(); await tick();
  assert.equal(page.byId.clubName.textContent, "社團B", "the club clicked last ends up on screen");
  page.byId.clubPost.elements.body.value = "hello";
  page.byId.clubPost.dispatch("submit");
  await tick(); await tick();
  const post = calls.find(input => input.action === "post");
  assert.ok(post, "the post was sent");
  assert.equal(post.clubId, "B", "the post goes to the club the screen shows");
});

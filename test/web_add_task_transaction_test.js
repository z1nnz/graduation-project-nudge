const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const app = fs
  .readFileSync(path.join(root, "web_dashboard/assets/app.js"), "utf8")
  .replace(/\r\n/g, "\n");

function extractFunction(name) {
  const start = app.indexOf(`async function ${name}(`);
  assert.notEqual(start, -1, `${name} must exist`);
  const end = app.indexOf("\n}\n", start);
  return app.slice(start, end + 2);
}

function loadAddTask(store, { beforeTransaction, user = { uid: "user-1" } } = {}) {
  const toasts = [];
  const docRef = {
    get() {
      throw new Error("addFirestoreTask must read inside the transaction");
    },
    update() {
      throw new Error("addFirestoreTask must write inside the transaction");
    },
  };
  const db = {
    collection: () => ({ doc: uid => { assert.equal(uid, "user-1"); return docRef; } }),
    async runTransaction(work) {
      // Another device writes after the click but before the transaction.
      if (beforeTransaction) beforeTransaction(store);
      const writes = [];
      const result = await work({
        async get(ref) {
          assert.equal(ref, docRef);
          return { exists: Boolean(store.doc), data: () => structuredClone(store.doc) };
        },
        update(ref, fields) {
          assert.equal(ref, docRef);
          writes.push(fields);
        },
      });
      for (const fields of writes) Object.assign(store.doc, fields);
      return result;
    },
  };
  const context = {
    console,
    Date,
    structuredClone,
    db,
    firebase: { auth: () => ({ currentUser: user }) },
    toast: message => toasts.push(message),
    generateUUID: () => "new-task-id",
    localStorage: { getItem: key => (key === "nudgeActiveDemoUserId" ? "stale-account" : null) },
  };
  vm.runInNewContext(
    `${extractFunction("addFirestoreTask")}\nthis.addFirestoreTask = addFirestoreTask;`,
    context,
  );
  return { addFirestoreTask: context.addFirestoreTask, toasts };
}

test("adding a task keeps a change another device made just before", async () => {
  const store = { doc: { tasks: [{ id: "A", isDone: false }, { id: "B", isDone: false }] } };
  const { addFirestoreTask, toasts } = loadAddTask(store, {
    beforeTransaction: s => {
      s.doc.tasks = [{ id: "A", isDone: true }, { id: "B", isDone: false }];
    },
  });
  await addFirestoreTask("讀書 30 分鐘");
  assert.deepEqual(JSON.parse(JSON.stringify(store.doc.tasks.map(t => [t.id, t.isDone]))), [
    ["A", true],
    ["B", false],
    ["new-task-id", false],
  ]);
  assert.equal(store.doc.tasks[2].title, "讀書 30 分鐘");
  assert.equal(store.doc.tasks[2].userId, "user-1");
  assert.deepEqual(toasts, ["已成功新增任務：讀書 30 分鐘"]);
});

test("adding a task to a missing user document writes nothing", async () => {
  const store = { doc: null };
  const { addFirestoreTask, toasts } = loadAddTask(store);
  await addFirestoreTask("任務");
  assert.equal(store.doc, null);
  assert.deepEqual(toasts, ["找不到帳號資料，請先完成帳號設定。"]);
});


test("adding a task asks the user to sign in if the session is missing", async () => {
  const store = { doc: { tasks: [] } };
  const { addFirestoreTask, toasts } = loadAddTask(store, { user: null });
  await addFirestoreTask("任務");
  assert.deepEqual(store.doc.tasks, []);
  assert.deepEqual(toasts, ["請先登入帳號再新增任務。"]);
});

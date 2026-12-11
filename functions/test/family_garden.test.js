import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { deleteApp, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { familyReviewDate, gardenStages, createFamilyGardenHandler, createDueFamilyLettersHandler } from "../src/family-garden-service.js";

test("the weekly review switches at 18:00 Taiwan time on Sunday", () => {
  assert.equal(familyReviewDate(new Date("2026-11-22T09:59:59Z")), "2026-11-15");
  assert.equal(familyReviewDate(new Date("2026-11-22T10:00:00Z")), "2026-11-22");
  assert.equal(familyReviewDate(new Date("2026-11-23T00:00:00Z")), "2026-11-22");
});

test("the garden exposes only capped stages for completed consented activity", () => {
  const sessions = [
    ...Array.from({ length: 5 }, () => ({ status: "completed", activityType: "focus", metricValue: 25 })),
    { status: "completed", activityType: "exercise", metricValue: 40 },
    { status: "active", activityKind: "exercise", metricValue: 40 },
    { status: "completed", activityType: "sleep", metricValue: 8, startedAt: "2026-11-21T14:00:00Z", endedAt: "2026-11-21T22:00:00Z" },
    { status: "completed", activityKind: "sleep", metricValue: 8, startedAt: "2026-11-21T15:00:00Z", endedAt: "2026-11-21T22:00:00Z" },
  ];
  assert.deepEqual(gardenStages(sessions, { summary: true, healthTrends: true }),
    { sunflower: 3, sapling: 1, moonflower: 1 });
  assert.deepEqual(gardenStages(sessions, { summary: true, healthTrends: false }),
    { sunflower: 3, sapling: 0, moonflower: 0 });
  assert.deepEqual(gardenStages(sessions, {}), { sunflower: 0, sapling: 0, moonflower: 0 });
});

test("no family operation can use an unauthenticated request", async () => {
  const call = createFamilyGardenHandler(null);
  await assert.rejects(call({ data: { action: "view", linkId: "family" } }),
    { code: "unauthenticated" });
});

test("a parent sees their scheduled letters and can cancel one before it is sent", {
  skip: !process.env.FIRESTORE_EMULATOR_HOST,
}, async () => {
  const suffix = randomUUID();
  const app = initializeApp({ projectId: "nudge-discipline-app" }, suffix);
  const now = new Date("2026-12-01T00:00:00Z");
  try {
    const db = getFirestore(app);
    const call = createFamilyGardenHandler(db, () => now);
    const [parent, child] = ["p-" + suffix, "c-" + suffix];
    const linkId = "fam-" + suffix;
    await db.collection("family_links").doc(linkId).set({ status: "active", guardianId: parent, childId: child,
      participantIds: [parent, child], consentScopes: {} });
    const invoke = (uid, action, data = {}) => call({ auth: { uid }, data: { linkId, action, ...data } });
    await invoke(parent, "schedule", { kind: "date", date: "2026-12-03", body: "加油" });
    const view = await invoke(parent, "view");
    assert.equal(view.scheduled.length, 1);
    assert.equal(view.scheduled[0].body, "加油");
    assert.equal((await invoke(child, "view")).scheduled, undefined);
    await assert.rejects(invoke(child, "cancelLetter", { letterId: view.scheduled[0].id }), { code: "permission-denied" });
    await invoke(parent, "cancelLetter", { letterId: view.scheduled[0].id });
    assert.deepEqual((await invoke(parent, "view")).scheduled, []);
    const stored = await db.collection("family_scheduled_letters").doc(view.scheduled[0].id).get();
    assert.equal(stored.data().status, "cancelled");
  } finally { await deleteApp(app); }
});

test("cancelled letters never hold up letters that are due later", {
  skip: !process.env.FIRESTORE_EMULATOR_HOST,
}, async () => {
  const suffix = randomUUID();
  const app = initializeApp({ projectId: "nudge-discipline-app" }, suffix);
  const now = new Date("2026-12-01T00:00:00Z");
  try {
    const db = getFirestore(app);
    const call = createFamilyGardenHandler(db, () => now);
    const [parent, child] = ["p-" + suffix, "c-" + suffix];
    const linkId = "fam-" + suffix;
    await db.collection("family_links").doc(linkId).set({ status: "active", guardianId: parent, childId: child,
      participantIds: [parent, child], consentScopes: {} });
    await call({ auth: { uid: parent }, data: { linkId, action: "schedule", kind: "date", date: "2026-12-03", body: "取消" } });
    const [letter] = (await call({ auth: { uid: parent }, data: { linkId, action: "view" } })).scheduled;
    await call({ auth: { uid: parent }, data: { linkId, action: "cancelLetter", letterId: letter.id } });
    const stored = (await db.collection("family_scheduled_letters").doc(letter.id).get()).data();
    assert.equal(stored.dueAt, undefined, "a cancelled letter leaves the due queue");
    // An older cancelled letter still carrying a due date is cleared by the next run.
    const old = db.collection("family_scheduled_letters").doc("old-" + suffix);
    await old.set({ linkId, guardianId: parent, childId: child, status: "cancelled", body: "x",
      dueAt: "2026-11-01T01:00:00.000Z", createdAt: "2026-10-01T00:00:00.000Z" });
    // A clock just after the old letter, so letters other tests are using are not touched.
    await createDueFamilyLettersHandler(db, () => new Date("2026-11-01T01:00:30Z"))();
    assert.equal((await old.get()).data().dueAt, undefined);
  } finally { await deleteApp(app); }
});

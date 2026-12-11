import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { deleteApp, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { createGuildCalendarHandler, createGuildEventSchedule, eventSettings } from "../src/guild-calendar-service.js";

const settings = {
  title: "Study together", kind: "study", voiceEnabled: true,
  startsAt: "2026-11-25T12:00:00Z", endsAt: "2026-11-25T13:00:00Z",
};

test("guild event sets reminder and room closure relative to its own times", () => {
  const now = Date.parse("2026-11-25T11:00:00Z");
  const event = eventSettings(settings, now);
  assert.equal(event.remindAt, "2026-11-25T11:30:00.000Z");
  assert.equal(event.closeAt, "2026-11-25T14:00:00.000Z");
  assert.throws(() => eventSettings({ ...settings, endsAt: settings.startsAt }, now),
    { code: "invalid-argument" });
});

test("attendance is private; room and reminders follow the published schedule", {
  skip: !process.env.FIRESTORE_EMULATOR_HOST,
}, async () => {
  const suffix = randomUUID();
  const app = initializeApp({ projectId: "nudge-discipline-app" }, suffix);
  let now = new Date("2026-11-25T11:10:00Z");
  try {
    const db = getFirestore(app);
    const handler = createGuildCalendarHandler(db, () => now);
    const schedule = createGuildEventSchedule(db, () => now);
    const owner = "guild-owner-" + suffix;
    const member = "guild-member-" + suffix;
    const outsider = "guild-outsider-" + suffix;
    const groupId = "guild-" + suffix;
    const invoke = (uid, action, data = {}) => handler({ auth: { uid }, data: { ...data, groupId, action } });
    await db.collection("groups").doc(groupId).set({ status: "active", ownerId: owner, memberIds: [owner, member] });
    await assert.rejects(invoke(outsider, "list"), { code: "permission-denied" });
    await assert.rejects(invoke(member, "create", settings), { code: "permission-denied" });
    await invoke(owner, "create", settings);
    const eventId = (await invoke(owner, "list")).events[0].id;
    await assert.rejects(invoke(member, "join", { eventId }), { code: "failed-precondition" });
    await invoke(member, "rsvp", { eventId, status: "going" });
    assert.equal((await invoke(owner, "list")).events[0].status, null);
    for (const body of ["One", "Two", "Three"]) await invoke(owner, "pin", { body });
    await assert.rejects(invoke(owner, "pin", { body: "Four" }), { code: "resource-exhausted" });
    const noticeId = (await invoke(member, "list")).notices[0].id;
    await invoke(member, "ack", { noticeId });
    assert.equal((await invoke(member, "list")).notices.find(notice => notice.id === noticeId).count, undefined);
    const view = (await invoke(owner, "list")).notices.find(notice => notice.id === noticeId);
    assert.equal(view.count, 1);
    assert.equal(Object.values(view).includes(member), false);
    now = new Date("2026-11-25T11:30:00Z");
    await schedule();
    await schedule();
    const notifications = await db.collection("user_notifications").where("recipientUserId", "==", member).get();
    assert.equal(notifications.size, 1);
    assert.equal(notifications.docs[0].data().kind, "guild_event_reminder");
    now = new Date("2026-11-25T12:00:00Z");
    await schedule();
    const { roomId } = await invoke(member, "join", { eventId });
    const room = db.collection("rooms").doc(roomId);
    assert.equal((await room.get()).data().ownerId, owner);
    assert.equal((await room.get()).data().voiceEnabled, true);
    const projection = (await room.collection("members").doc(member).get()).data();
    assert.equal(projection.approvalStatus, "approved");
    assert.equal(projection.activeSessionId, null);
    assert.equal((await room.collection("activity_sessions").get()).size, 0);
    now = new Date("2026-11-25T14:00:00Z");
    await schedule();
    assert.equal((await room.get()).data().status, "closed");
  } finally { await deleteApp(app); }
});

test("handing the group to someone else mid-event does not lock members out of the event room", {
  skip: !process.env.FIRESTORE_EMULATOR_HOST,
}, async () => {
  const suffix = randomUUID();
  const app = initializeApp({ projectId: "nudge-discipline-app" }, suffix);
  let now = new Date("2026-11-25T11:10:00Z");
  try {
    const db = getFirestore(app);
    const handler = createGuildCalendarHandler(db, () => now);
    const schedule = createGuildEventSchedule(db, () => now);
    const [owner, next, member] = ["o", "n", "m"].map(role => role + "-" + suffix);
    const groupId = "guild-x-" + suffix;
    const invoke = (uid, action, data = {}) => handler({ auth: { uid }, data: { ...data, groupId, action } });
    const group = db.collection("groups").doc(groupId);
    await group.set({ status: "active", ownerId: owner, memberIds: [owner, next, member] });
    await invoke(owner, "create", settings);
    const eventId = (await invoke(owner, "list")).events[0].id;
    for (const uid of [next, member]) await invoke(uid, "rsvp", { eventId, status: "going" });
    now = new Date("2026-11-25T12:00:00Z");
    await schedule();
    await invoke(next, "join", { eventId });
    await group.update({ ownerId: next });
    const { roomId } = await invoke(member, "join", { eventId });
    assert.ok(roomId);
  } finally { await deleteApp(app); }
});

test("many past events never push today's or future events off the calendar", {
  skip: !process.env.FIRESTORE_EMULATOR_HOST,
}, async () => {
  const suffix = randomUUID();
  const app = initializeApp({ projectId: "nudge-discipline-app" }, suffix);
  const now = new Date("2026-11-25T11:00:00Z");
  try {
    const db = getFirestore(app);
    const handler = createGuildCalendarHandler(db, () => now);
    const owner = "past-owner-" + suffix;
    const groupId = "guild-past-" + suffix;
    await db.collection("groups").doc(groupId).set({ status: "active", ownerId: owner, memberIds: [owner] });
    const batch = db.batch();
    for (let i = 0; i < 160; i += 1) {
      const startsAt = new Date(now.getTime() - (i + 1) * 3600_000 * 12).toISOString();
      batch.set(db.collection("guild_events").doc(`past-${suffix}-${i}`), {
        ...eventSettings({ ...settings, startsAt, endsAt: new Date(Date.parse(startsAt) + 3600_000).toISOString() }, Date.parse(startsAt) - 3600_000),
        groupId, id: `past-${suffix}-${i}`,
      });
    }
    await batch.commit();
    await handler({ auth: { uid: owner }, data: { groupId, action: "create", ...settings, startsAt: "2026-11-26T12:00:00Z", endsAt: "2026-11-26T13:00:00Z" } });
    const { events } = await handler({ auth: { uid: owner }, data: { groupId, action: "list" } });
    assert.ok(events.some(event => event.startsAt === "2026-11-26T12:00:00.000Z"));
  } finally { await deleteApp(app); }
});

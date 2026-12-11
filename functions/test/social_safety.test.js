import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { deleteApp, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { createSocialSafetyHandler, hiddenBySafety } from "../src/social-safety-service.js";
import { createFriendCabinVisitHandler } from "../src/friend-cabin-visit.js";

test("a block hides the peer in either direction", () => {
  assert.equal(hiddenBySafety({ blocked: ["peer"] }, "peer"), true);
  assert.equal(hiddenBySafety({ blockedBy: ["peer"] }, "peer"), true);
  assert.equal(hiddenBySafety(undefined, "peer"), false);
  assert.equal(hiddenBySafety({ blocked: ["peer"] }, "another"), false);
});

test("Cloud gating, family confirmation, report status and moderation audit", {
  skip: !process.env.FIRESTORE_EMULATOR_HOST,
}, async () => {
  const suffix = randomUUID();
  const app = initializeApp({ projectId: "nudge-discipline-app" }, suffix);
  try {
    const db = getFirestore(app);
    const call = createSocialSafetyHandler(db);
    const cabin = createFriendCabinVisitHandler(db);
    const [owner, child, guest, outsider, staff] = ["owner", "child", "guest", "outsider", "staff"].map(role => role + suffix);
    const invoke = (uid, action, data = {}) => call({ auth: { uid }, data: { ...data, action } });
    const room = db.collection("rooms").doc("safety-" + suffix);
    const link = db.collection("family_links").doc("safety-" + suffix);
    const users = db.collection("users");
    const batch = db.batch();
    for (const uid of [owner, child, guest, outsider, staff]) {
      batch.set(users.doc(uid), { displayName: "Resident", ...(uid === staff ? { staffRole: "operator" } : {}) });
      batch.set(db.collection("public_profiles").doc(uid), { nickname: "Resident" });
    }
    batch.set(users.doc(owner).collection("friends").doc(guest), { id: guest });
    batch.set(users.doc(guest).collection("friends").doc(owner), { id: owner });
    batch.set(db.collection("friend_visit_settings").doc(owner), { allowVisits: true, shareCabin: true });
    batch.set(link, { status: "active", guardianId: owner, childId: child, participantIds: [owner, child] });
    batch.set(room, { status: "active", ownerId: owner, visibility: "private", memberIds: [owner, child, guest] });
    for (const uid of [owner, child, guest]) {
      batch.set(room.collection("members").doc(uid), { memberId: uid, approvalStatus: "approved" });
      batch.set(room.collection("messages").doc(uid), { senderId: uid, type: "text", text: "Hello", createdAt: new Date().toISOString() });
    }
    await batch.commit();

    const view = await invoke(child, "familyView", { linkId: link.id });
    assert.equal(view.isChild, true);
    await assert.rejects(invoke(owner, "setChildProtection", {
      linkId: link.id, allowVoice: false, allowStrangerMentions: false, confirm: true,
    }), { code: "permission-denied" });
    await assert.rejects(invoke(outsider, "familyView", { linkId: link.id }), { code: "permission-denied" });
    await invoke(child, "setChildProtection", {
      linkId: link.id, allowVoice: false, allowStrangerMentions: false, confirm: true,
    });
    assert.deepEqual(await invoke(owner, "familyView", { linkId: link.id }),
      { isChild: false, allowVoice: false, allowStrangerMentions: false });

    await invoke(owner, "report", { type: "roomMessage", targetId: guest, roomId: room.id, reason: "spam", details: "Repeated links" });
    assert.equal((await invoke(owner, "reports")).reports[0].status, "pending");
    await assert.rejects(invoke(outsider, "staffReports"), { code: "permission-denied" });
    const queue = await invoke(staff, "staffReports");
    const report = queue.reports.find(entry => entry.id.includes(room.id));
    assert.equal(report.evidence, "Hello");
    await assert.rejects(invoke(owner, "review", { reportId: report.id, status: "reviewed" }), { code: "permission-denied" });
    await invoke(staff, "review", { reportId: report.id, status: "reviewed" });
    assert.equal((await invoke(owner, "reports")).reports[0].status, "reviewed");

    await invoke(owner, "block", { targetId: guest });
    const own = await invoke(owner, "roomMessages", { roomId: room.id });
    const peer = await invoke(guest, "roomMessages", { roomId: room.id });
    assert.equal(own.messages.some(entry => entry.senderId === guest), false);
    assert.equal(peer.messages.some(entry => entry.senderId === owner), false);
    await assert.rejects(cabin({ auth: { uid: guest }, data: { action: "leave", hostId: owner, noteKey: "cheer", stickerKey: "cheer" } }),
      { code: "permission-denied" });
    await invoke(owner, "unblock", { targetId: guest });
    const moderate = (uid, options) => invoke(uid, "moderate", { scope: "room", scopeId: room.id,
      targetId: guest, reason: "Repeated links", ...options });
    await assert.rejects(moderate(child, { operation: "mute", minutes: 10 }), { code: "permission-denied" });
    await moderate(owner, { operation: "mute", minutes: 10 });
    await moderate(owner, { operation: "deleteMessage" });
    await moderate(owner, { operation: "remove" });
    assert.equal((await room.collection("messages").doc(guest).get()).data().moderated, true);
    assert.equal((await room.collection("members").doc(guest).get()).exists, false);
    assert.equal((await room.collection("activity_sessions").get()).size, 0);
    assert.equal((await invoke(guest, "reports")).actions.length, 3);

    const group = db.collection("groups").doc("safety-" + suffix);
    const membership = db.collection("relationship_memberships").doc("group--" + group.id + "--" + guest);
    await group.set({ ownerId: owner, status: "active", memberIds: [owner, child, guest] });
    await membership.set({ status: "active" });
    const removal = { scope: "group", scopeId: group.id, operation: "remove", targetId: guest, reason: "Repeated links" };
    await assert.rejects(invoke(child, "moderate", removal), { code: "permission-denied" });
    await invoke(owner, "moderate", removal);
    assert.equal((await membership.get()).data().status, "ended");
    assert.equal((await group.get()).data().lastMembershipChange.memberId, guest);
    assert.equal((await invoke(guest, "reports")).actions.length, 4);
  } finally { await deleteApp(app); }
});

test("staff remove reported content: a message, a room name and a nickname", {
  skip: !process.env.FIRESTORE_EMULATOR_HOST,
}, async () => {
  const suffix = randomUUID();
  const app = initializeApp({ projectId: "nudge-discipline-app" }, suffix);
  try {
    const db = getFirestore(app);
    const call = createSocialSafetyHandler(db);
    const [reporter, offender, staff] = ["reporter", "offender", "staff"].map(role => role + suffix);
    const tag = suffix.slice(0, 8);
    const invoke = (uid, action, data = {}) => call({ auth: { uid }, data: { ...data, action } });
    const room = db.collection("rooms").doc("takedown-" + suffix);
    const batch = db.batch();
    for (const uid of [reporter, offender, staff]) {
      batch.set(db.collection("users").doc(uid), { displayName: "Resident", nickname: "Resident", ...(uid === staff ? { staffRole: "admin" } : {}) });
      batch.set(db.collection("public_profiles").doc(uid), { nickname: uid === offender ? "髒話暱稱" + tag : "Resident" });
    }
    batch.set(room, { status: "active", ownerId: offender, visibility: "public", name: "歧視房名" + tag, memberIds: [offender, reporter] });
    for (const uid of [offender, reporter]) batch.set(room.collection("members").doc(uid), { memberId: uid, approvalStatus: "approved" });
    batch.set(room.collection("messages").doc(offender), { senderId: offender, type: "text", text: "歧視字眼" + tag, createdAt: new Date().toISOString() });
    await batch.commit();

    await invoke(reporter, "report", { type: "roomMessage", targetId: offender, roomId: room.id, reason: "harassment" });
    await invoke(reporter, "report", { type: "roomName", targetId: room.id, reason: "harassment" });
    await invoke(reporter, "report", { type: "nickname", targetId: offender, reason: "harassment" });
    const queue = (await invoke(staff, "staffReports")).reports;
    const evidence = { roomMessage: "歧視字眼" + tag, roomName: "歧視房名" + tag, nickname: "髒話暱稱" + tag };
    const find = type => queue.find(item => item.type === type && item.evidence === evidence[type]);
    await assert.rejects(invoke(reporter, "takedown", { reportId: find("nickname").id }), { code: "permission-denied" });
    for (const type of ["roomMessage", "roomName", "nickname"]) await invoke(staff, "takedown", { reportId: find(type).id });

    assert.equal((await room.collection("messages").doc(offender).get()).data().text, "訊息已移除");
    assert.equal((await room.get()).data().name, "自律房");
    assert.equal((await db.collection("public_profiles").doc(offender).get()).data().nickname, "小鎮居民");
    assert.equal((await db.collection("users").doc(offender).get()).data().nickname, "小鎮居民");
    const mine = (await invoke(reporter, "reports")).reports;
    assert.equal(mine.length, 3);
    assert.equal(mine.every(item => item.status === "removed"), true);
    assert.equal((await db.collection("audit_events").where("actorUserId", "==", staff).where("action", "==", "safety.report.takedown").get()).size, 3);
  } finally { await deleteApp(app); }
});

test("someone removed from the group can no longer read its study room chat", {
  skip: !process.env.FIRESTORE_EMULATOR_HOST,
}, async () => {
  const suffix = randomUUID();
  const app = initializeApp({ projectId: "nudge-discipline-app" }, suffix);
  try {
    const db = getFirestore(app);
    const call = createSocialSafetyHandler(db);
    const [owner, kept, gone] = ["owner", "kept", "gone"].map(role => role + suffix);
    const group = db.collection("groups").doc("g-" + suffix);
    const room = db.collection("rooms").doc("gr-" + suffix);
    const batch = db.batch();
    batch.set(group, { status: "active", ownerId: owner, memberIds: [owner, kept] });
    batch.set(room, { status: "active", ownerId: owner, memberIds: [owner, kept, gone], guildGroupId: group.id,
      guildClosesAt: new Date(Date.now() + 3600_000) });
    for (const uid of [owner, kept, gone]) batch.set(room.collection("members").doc(uid), { memberId: uid, approvalStatus: "approved" });
    batch.set(room.collection("messages").doc("m1"), { senderId: owner, type: "text", text: "hi", createdAt: new Date().toISOString() });
    await batch.commit();
    const read = uid => call({ auth: { uid }, data: { action: "roomMessages", roomId: room.id } });
    assert.equal((await read(kept)).messages.length, 1);
    await assert.rejects(read(gone), { code: "permission-denied" });
  } finally { await deleteApp(app); }
});

test("a hurtful group name can be reported by a member and renamed by staff", {
  skip: !process.env.FIRESTORE_EMULATOR_HOST,
}, async () => {
  const suffix = randomUUID();
  const app = initializeApp({ projectId: "nudge-discipline-app" }, suffix);
  try {
    const db = getFirestore(app);
    const call = createSocialSafetyHandler(db);
    const [owner, member, outsider, staff] = ["owner", "member", "outsider", "staff"].map(role => role + suffix);
    const invoke = (uid, action, data = {}) => call({ auth: { uid }, data: { ...data, action } });
    const group = db.collection("groups").doc("gn-" + suffix);
    const tag = suffix.slice(0, 8);
    const batch = db.batch();
    batch.set(db.collection("users").doc(staff), { staffRole: "admin" });
    batch.set(group, { status: "active", ownerId: owner, memberIds: [owner, member], name: "歧視團名" + tag });
    for (const uid of [owner, member]) {
      batch.set(db.collection("relationship_memberships").doc(`group--${group.id}--${uid}`), { scopeName: "歧視團名" + tag, status: "active" });
    }
    await batch.commit();
    await assert.rejects(invoke(outsider, "report", { type: "groupName", targetId: group.id, reason: "harassment" }), { code: "permission-denied" });
    await invoke(member, "report", { type: "groupName", targetId: group.id, reason: "harassment" });
    const report = (await invoke(staff, "staffReports")).reports.find(item => item.type === "groupName" && item.evidence === "歧視團名" + tag);
    assert.ok(report);
    await invoke(staff, "takedown", { reportId: report.id });
    assert.equal((await group.get()).data().name, "團體");
    assert.equal((await db.collection("relationship_memberships").doc(`group--${group.id}--${member}`).get()).data().scopeName, "團體");
  } finally { await deleteApp(app); }
});

test("staff removing a cabin guestbook note also removes the mailbox copy", {
  skip: !process.env.FIRESTORE_EMULATOR_HOST,
}, async () => {
  const { createHash } = await import("node:crypto");
  const suffix = randomUUID();
  const app = initializeApp({ projectId: "nudge-discipline-app" }, suffix);
  try {
    const db = getFirestore(app);
    const call = createSocialSafetyHandler(db);
    const [host, visitor, staff] = ["host", "visitor", "staff"].map(role => role + suffix);
    const invoke = (uid, action, data = {}) => call({ auth: { uid }, data: { ...data, action } });
    const visit = db.collection("friend_visits").doc("v-" + suffix);
    const notice = db.collection("user_notifications").doc("cabin-guest--" + createHash("sha256").update(visit.id).digest("hex"));
    const batch = db.batch();
    batch.set(db.collection("users").doc(staff), { staffRole: "admin" });
    batch.set(visit, { schemaVersion: 2, hostId: host, visitorId: visitor, noteKey: "cheer", stickerKey: "fire", removed: false });
    batch.set(notice, { recipientUserId: host, kind: "friend_cabin_letter", status: "unread" });
    await batch.commit();
    await invoke(host, "report", { type: "guestbook", targetId: visit.id, reason: "harassment" });
    const reports = await db.collection("safety_reports").where("targetId", "==", visit.id).get();
    assert.equal(reports.size, 1);
    await invoke(staff, "takedown", { reportId: reports.docs[0].ref.path });
    const after = (await visit.get()).data();
    assert.equal(after.removed, true);
    assert.equal(after.noteKey, null);
    assert.equal((await notice.get()).exists, false);
  } finally { await deleteApp(app); }
});

test("one account can file at most 20 reports a day", {
  skip: !process.env.FIRESTORE_EMULATOR_HOST,
}, async () => {
  const suffix = randomUUID();
  const app = initializeApp({ projectId: "nudge-discipline-app" }, suffix);
  try {
    const db = getFirestore(app);
    const call = createSocialSafetyHandler(db, () => new Date("2026-12-11T04:00:00Z"));
    const reporter = "reporter" + suffix;
    const batch = db.batch();
    for (let i = 0; i < 21; i += 1) batch.set(db.collection("public_profiles").doc(`p${i}-${suffix}`), { nickname: "n" + i });
    await batch.commit();
    for (let i = 0; i < 20; i += 1) {
      await call({ auth: { uid: reporter }, data: { action: "report", type: "nickname", targetId: `p${i}-${suffix}`, reason: "harassment" } });
    }
    await assert.rejects(call({ auth: { uid: reporter }, data: { action: "report", type: "nickname", targetId: `p20-${suffix}`, reason: "harassment" } }),
      { code: "resource-exhausted" });
  } finally { await deleteApp(app); }
});

test("the author is told by letter when staff remove their content", {
  skip: !process.env.FIRESTORE_EMULATOR_HOST,
}, async () => {
  const suffix = randomUUID();
  const app = initializeApp({ projectId: "nudge-discipline-app" }, suffix);
  try {
    const db = getFirestore(app);
    const call = createSocialSafetyHandler(db);
    const [reporter, offender, staff] = ["reporter", "offender", "staff"].map(role => role + suffix);
    const invoke = (uid, action, data = {}) => call({ auth: { uid }, data: { ...data, action } });
    const batch = db.batch();
    batch.set(db.collection("users").doc(staff), { staffRole: "admin" });
    batch.set(db.collection("users").doc(offender), { nickname: "壞名字" });
    batch.set(db.collection("public_profiles").doc(offender), { nickname: "壞名字" });
    await batch.commit();
    await invoke(reporter, "report", { type: "nickname", targetId: offender, reason: "harassment" });
    const reports = await db.collection("safety_reports").where("targetId", "==", offender).get();
    await invoke(staff, "takedown", { reportId: reports.docs[0].ref.path });
    const letters = await db.collection("user_notifications").where("recipientUserId", "==", offender).get();
    assert.equal(letters.size, 1);
    const letter = letters.docs[0].data();
    assert.equal(letter.kind, "safety_takedown");
    assert.equal(letter.status, "unread");
    assert.match(letter.body, /暱稱/);
    assert.equal(JSON.stringify(letter).includes(reporter), false, "the reporter stays anonymous");
  } finally { await deleteApp(app); }
});

import { createHash } from "node:crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";

const reasons = new Set(["harassment", "hate", "spam", "privacy", "other"]);
const types = new Set(["roomMessage", "guestbook", "roomName", "nickname", "clubPost", "groupName"]);
const muteMinutes = new Set([10, 60, 1440]);
const staffRoles = new Set(["developer", "operator", "admin"]);
const hash = (...parts) => createHash("sha256").update(JSON.stringify(parts)).digest("hex");

function fail(code, message) { throw new HttpsError(code, message); }
function identifier(value) {
  if (typeof value !== "string" || !/^[^/]{1,180}$/.test(value)) fail("invalid-argument", "Invalid identity.");
  return value;
}
function text(value, max, required = false) {
  const result = typeof value === "string" ? value.trim() : "";
  if (result.length > max || required && !result) fail("invalid-argument", "Invalid text length.");
  return result;
}
export function hiddenBySafety(data, peer) {
  return (data?.blocked || []).includes(peer) || (data?.blockedBy || []).includes(peer);
}
export function safetyDocument(db, uid) {
  return db.collection("social_safety").doc(uid);
}
function role(user) {
  return user?.developerAccess === true || staffRoles.has(user?.staffRole);
}
function approved(room, membership, uid) {
  return room?.status === "active" && room.memberIds.includes(uid) &&
    membership?.data()?.approvalStatus === "approved";
}
// A group study room is open only to current members of that group, and only until it closes.
async function guildAllows(db, tx, room, uid) {
  if (!room?.guildGroupId) return true;
  const group = (await tx.get(db.collection("groups").doc(room.guildGroupId))).data();
  const closes = room.guildClosesAt?.toMillis?.() ?? Date.parse(room.guildClosesAt ?? "");
  return group?.status === "active" && (group.memberIds || []).includes(uid) && !(closes <= Date.now());
}
function publicName(doc) {
  const data = doc.data();
  return String(data?.displayName || data?.nickname || "小鎮居民").slice(0, 80);
}

async function moderationSnapshot(db, tx, uid, input) {
  const target = identifier(input.targetId);
  if (input.type === "roomMessage" || input.type === "roomName") {
    const room = db.collection("rooms").doc(input.type === "roomName" ? target : identifier(input.roomId));
    const [metadata, membership] = await tx.getAll(room, room.collection("members").doc(uid));
    const data = metadata.data();
    if (!data || !approved(data, membership, uid) && !(input.type === "roomName" && data.visibility === "public" && data.status === "active")) {
      fail("permission-denied", "Room is unavailable.");
    }
    if (input.type === "roomName") return { senderId: data.ownerId, evidence: data.name };
    const message = room.collection("messages").doc(target);
    const entry = (await tx.get(message)).data();
    const preferences = (await tx.get(safetyDocument(db, uid))).data();
    if (!entry || hiddenBySafety(preferences, entry.senderId)) fail("permission-denied", "Message is unavailable.");
    return {
      senderId: entry.senderId, evidence: entry.text, messageType: entry.type,
      legacy: message.collection("chat_reports").doc(uid),
    };
  }
  if (input.type === "groupName") {
    const group = (await tx.get(db.collection("groups").doc(target))).data();
    if (!group || group.status !== "active" || !(group.memberIds || []).includes(uid)) fail("permission-denied", "Group is unavailable.");
    return { senderId: group.ownerId, evidence: String(group.name || "") };
  }
  if (input.type === "clubPost") {
    const post = (await tx.get(db.collection("club_posts").doc(target))).data();
    if (!post || !(await tx.get(db.collection("club_members").doc(hash(post.clubId, uid)))).exists) {
      fail("permission-denied", "Post is unavailable.");
    }
    return { senderId: post.authorId, evidence: post.body };
  }
  if (input.type === "guestbook") {
    const entry = (await tx.get(db.collection("friend_visits").doc(target))).data();
    if (!entry || entry.hostId !== uid || entry.removed === true) fail("permission-denied", "Guestbook entry is unavailable.");
    return { senderId: entry.visitorId, evidence: String(entry.noteKey || entry.reactionKey || "") };
  }
  const profile = await tx.get(db.collection("public_profiles").doc(target));
  if (!profile.exists) fail("not-found", "Profile is unavailable.");
  return { senderId: target, evidence: publicName(profile) };
}

export function createSocialSafetyHandler(db, clock = () => new Date()) {
  const audit = db.collection("audit_events");
  const reports = db.collection("safety_reports");
  const users = db.collection("users");
  return async ({ auth, data }) => {
    const uid = auth?.uid;
    if (!uid) fail("unauthenticated", "Sign-in is required.");
    const input = data || {};
    const local = safetyDocument(db, uid);
    const instant = clock();
    const now = instant.toISOString();
    if (input.action === "settings") {
      const [settings, user] = await Promise.all([local.get(), users.doc(uid).get()]);
      const ids = settings.data()?.blocked || [];
      const profiles = ids.length ? await db.getAll(...ids.map(id => db.collection("public_profiles").doc(id))) : [];
      return { allowVoice: settings.data()?.allowVoice !== false, blocked: profiles.map(doc => ({ id: doc.id, name: publicName(doc) })), staff: role(user.data()) };
    }
    if (input.action === "reports" || input.action === "staffReports") {
      const staff = input.action === "staffReports";
      if (staff && !role((await users.doc(uid).get()).data())) fail("permission-denied", "Staff role is required.");
      const general = staff ? reports.where("status", "==", "pending") : reports.where("userId", "==", uid);
      const legacy = staff ? db.collectionGroup("chat_reports").where("status", "==", "pending") :
        db.collectionGroup("chat_reports").where("userId", "==", uid);
      const [entries, chat, actions] = await Promise.all([
        general.limit(200).get(), legacy.limit(200).get(),
        staff ? Promise.resolve(null) : audit.where("safetyTargetId", "==", uid).limit(80).get(),
      ]);
      // Oldest first, so nothing waits forever at the back of the queue.
      const when = doc => doc.data().createdAt?.toMillis?.() ?? (Date.parse(doc.data().createdAt) || 0);
      const list = [...entries.docs, ...chat.docs].sort((a, b) => when(a) - when(b)).map(doc => {
        const report = doc.data();
        return { id: doc.ref.path, type: report.targetType || "roomMessage",
          reason: report.reason || "other", details: report.details || "", status: report.status,
          evidence: staff ? report.evidence || report.text || "" : undefined,
        };
      });
      return { reports: list, actions: actions?.docs.map(doc => ({
        reason: doc.data().reason, action: doc.data().action, createdAt: doc.data().createdAt,
      })) || [] };
    }
    return db.runTransaction(async tx => {
      if (input.action === "block" || input.action === "unblock") {
        const target = identifier(input.targetId);
        if (target === uid) fail("invalid-argument", "Cannot block yourself.");
        const ref = safetyDocument(db, target);
        const [self, profile, fence] = await tx.getAll(local, users.doc(target), db.collection("account_deletion_fences").doc(target));
        const blocked = self.data()?.blocked || [];
        if (input.action === "block" && (!profile.exists || fence.exists)) fail("not-found", "Account is unavailable.");
        if (input.action === "block" && blocked.length >= 200 && !blocked.includes(target)) {
          fail("resource-exhausted", "Block list is full.");
        }
        if (input.action === "unblock" && !blocked.includes(target)) return {};
        const change = input.action === "block" ? FieldValue.arrayUnion : FieldValue.arrayRemove;
        tx.set(local, { userId: uid, blocked: change(target) }, { merge: true });
        if (!fence.exists && profile.exists) tx.set(ref, { userId: target, blockedBy: change(uid) }, { merge: true });
        return {};
      }
      if (input.action === "roomMessages" || input.action === "roomEvents") {
        const room = db.collection("rooms").doc(identifier(input.roomId));
        const [metadata, member, settings] = await tx.getAll(room, room.collection("members").doc(uid), local);
        const info = metadata.data();
        if (!approved(info, member, uid) || !(await guildAllows(db, tx, info, uid))) {
          fail("permission-denied", "Approved room membership is required.");
        }
        const chat = input.action === "roomMessages";
        const entries = await tx.get(room.collection(chat ? "messages" : "events")
          .orderBy("createdAt", "desc").limit(200));
        return { messages: entries.docs
          .filter(doc => !hiddenBySafety(settings.data(), doc.data()[chat ? "senderId" : "actorId"]))
          .slice(0, chat ? 60 : 40).map(doc => ({ ...doc.data(), id: doc.id })) };
      }
      if (input.action === "familyView" || input.action === "setChildProtection") {
        const link = (await tx.get(db.collection("family_links").doc(identifier(input.linkId)))).data();
        if (link?.status !== "active" || !link.participantIds?.includes(uid)) {
          fail("permission-denied", "Active family membership is required.");
        }
        if ((await tx.get(db.collection("account_deletion_fences").doc(link.childId))).exists) {
          fail("permission-denied", "Active family membership is required.");
        }
        const child = safetyDocument(db, link.childId);
        if (input.action === "setChildProtection") {
          if (link.childId !== uid || input.confirm !== true ||
              typeof input.allowVoice !== "boolean" || typeof input.allowStrangerMentions !== "boolean") {
            fail("permission-denied", "Only the child can confirm these settings.");
          }
          tx.set(child, { userId: uid, allowVoice: input.allowVoice,
            allowStrangerMentions: input.allowStrangerMentions }, { merge: true });
          return {};
        }
        const settings = (await tx.get(child)).data();
        return { isChild: link.childId === uid, allowVoice: settings?.allowVoice !== false,
          allowStrangerMentions: settings?.allowStrangerMentions !== false };
      }
      if (input.action === "report") {
        if (!types.has(input.type) || !reasons.has(input.reason)) fail("invalid-argument", "Choose a report type and reason.");
        const { legacy, senderId, evidence, messageType } = await moderationSnapshot(db, tx, uid, input);
        if (uid === senderId) fail("invalid-argument", "Select another member’s content.");
        const ref = legacy || reports.doc(hash(uid, input.type, input.targetId));
        // A daily cap per account (Taiwan day), so one account cannot flood the review queue.
        const day = new Date(instant.getTime() + 8 * 3600_000).toISOString().slice(0, 10);
        const quotaRef = db.collection("safety_report_quota").doc(uid);
        const [existing, quota] = await tx.getAll(ref, quotaRef);
        if (existing.exists) return {};
        const used = quota.data()?.day === day ? Number(quota.data().count) || 0 : 0;
        if (used >= 20) fail("resource-exhausted", "Daily report limit reached.");
        tx.set(quotaRef, { day, count: used + 1 });
        tx.create(ref, {
          userId: uid, senderId, targetType: input.type, targetId: input.targetId,
          reason: input.reason, details: text(input.details, 500), status: "pending",
          ...(legacy ? { text: evidence, type: messageType } : { evidence }),
          createdAt: Timestamp.fromDate(instant),
        });
        return {};
      }
      if (input.action === "review") {
        const actor = (await tx.get(users.doc(uid))).data();
        if (!role(actor)) fail("permission-denied", "Staff role is required.");
        const path = input.reportId;
        if (typeof path !== "string" || !/^(?:safety_reports\/[^/]+|rooms\/[^/]+\/messages\/[^/]+\/chat_reports\/[^/]+)$/.test(path) ||
            !["reviewed", "dismissed"].includes(input.status)) fail("invalid-argument", "Invalid report decision.");
        const ref = db.doc(path);
        if ((await tx.get(ref)).data()?.status !== "pending") fail("failed-precondition", "Report is not pending.");
        tx.update(ref, { status: input.status });
        tx.create(audit.doc(), { schemaVersion: 1, actorUserId: uid, actorPrincipalId: uid, action: "safety.report.review",
          targetId: path, result: { status: input.status }, createdAt: now });
        return {};
      }
      if (input.action === "takedown") {
        // Staff remove what was reported: the message, the room name, the nickname, the post or the note.
        const actor = (await tx.get(users.doc(uid))).data();
        if (!role(actor)) fail("permission-denied", "Staff role is required.");
        const path = input.reportId;
        if (typeof path !== "string" || !/^(?:safety_reports\/[^/]+|rooms\/[^/]+\/messages\/[^/]+\/chat_reports\/[^/]+)$/.test(path)) {
          fail("invalid-argument", "Invalid report.");
        }
        const ref = db.doc(path);
        const report = (await tx.get(ref)).data();
        if (!report || report.status !== "pending") fail("failed-precondition", "Report is not pending.");
        const type = report.targetType || "roomMessage";
        const neutral = "小鎮居民";
        const updates = [];
        if (type === "roomMessage") {
          const message = path.startsWith("rooms/") ? ref.parent.parent : null;
          if (message && (await tx.get(message)).exists) {
            updates.push(() => tx.update(message, { text: "訊息已移除", type: "text", mentionUid: FieldValue.delete(),
              replyTo: FieldValue.delete(), moderated: true }));
          }
        } else if (type === "roomName") {
          const roomRef = db.collection("rooms").doc(identifier(report.targetId));
          if ((await tx.get(roomRef)).exists) updates.push(() => tx.update(roomRef, { name: "自律房", updatedAt: now }));
        } else if (type === "nickname") {
          const target = identifier(report.targetId);
          const [profileDoc, userDoc] = await tx.getAll(db.collection("public_profiles").doc(target), users.doc(target));
          if (profileDoc.exists) updates.push(() => tx.update(profileDoc.ref, { nickname: neutral, updatedAt: now }));
          if (userDoc.exists) updates.push(() => tx.update(userDoc.ref, { nickname: neutral, displayName: neutral }));
        } else if (type === "groupName") {
          // Rename the group and the name copied onto each member's membership.
          const groupRef = db.collection("groups").doc(identifier(report.targetId));
          const group = (await tx.get(groupRef)).data();
          if (group) {
            const memberRefs = (group.memberIds || []).map(member =>
              db.collection("relationship_memberships").doc(`group--${groupRef.id}--${member}`));
            const memberships = memberRefs.length ? await tx.getAll(...memberRefs) : [];
            updates.push(() => tx.update(groupRef, { name: "團體", updatedAt: now }));
            memberships.filter(doc => doc.exists).forEach(doc => updates.push(() => tx.update(doc.ref, { scopeName: "團體" })));
          }
        } else if (type === "clubPost") {
          const post = db.collection("club_posts").doc(identifier(report.targetId));
          if ((await tx.get(post)).exists) updates.push(() => tx.delete(post));
        } else if (type === "guestbook") {
          const entry = db.collection("friend_visits").doc(identifier(report.targetId));
          // Same as the host removing it: hide the note and delete the mailbox copy of it.
          const notice = db.collection("user_notifications").doc("cabin-guest--" + createHash("sha256").update(entry.id).digest("hex"));
          if ((await tx.get(entry)).exists) {
            updates.push(() => tx.update(entry, { removed: true, noteKey: null, stickerKey: null }));
            updates.push(() => tx.delete(notice));
          }
        }
        updates.forEach(apply => apply());
        tx.update(ref, { status: "removed" });
        // Tell the author what was removed (never who reported it).
        if (report.senderId) {
          const what = { roomMessage: "一則自律房訊息", roomName: "自律房名稱", nickname: "暱稱", clubPost: "一則社團貼文",
            guestbook: "一則小屋留言", groupName: "團體名稱" }[type] || "一則內容";
          const letter = db.collection("user_notifications").doc();
          tx.create(letter, {
            schemaVersion: 1, notificationId: letter.id, recipientUserId: report.senderId,
            category: "safety", kind: "safety_takedown", sourceType: "safety_report",
            title: "你的內容已被移除", body: `你的${what}違反社群規範，已由管理員移除。請留意用詞，一起維護友善的小鎮。`,
            route: null, status: "unread", createdAt: now, updatedAt: now,
          });
        }
        tx.create(audit.doc(), { schemaVersion: 1, actorUserId: uid, actorPrincipalId: uid, action: "safety.report.takedown",
          targetId: path, safetyTargetId: report.senderId || null, result: { status: "removed", type }, createdAt: now });
        return {};
      }
      if (input.action !== "moderate" && input.action !== "members") fail("invalid-argument", "Unknown safety action.");
      const roomScope = input.scope === "room";
      if (!roomScope && input.scope !== "group") fail("invalid-argument", "Unknown moderation scope.");
      const scope = db.collection(roomScope ? "rooms" : "groups").doc(identifier(input.scopeId));
      const scopeData = (await tx.get(scope)).data();
      if (scopeData?.ownerId !== uid || scopeData.status !== "active") fail("permission-denied", "Manager role is required.");
      if (input.action === "members") {
        const ids = scopeData.memberIds.filter(id => id !== uid).slice(0, 100);
        const docs = ids.length ? await tx.getAll(...ids.map(id => db.collection("public_profiles").doc(id))) : [];
        return { members: docs.map(doc => ({ id: doc.id, name: publicName(doc) })) };
      }
      const reason = text(input.reason, 300, true);
      if (!["mute", "remove", "deleteMessage"].includes(input.operation)) fail("invalid-argument", "Unknown moderation operation.");
      let targetId = identifier(input.targetId);
      if (input.operation === "deleteMessage") {
        const ref = roomScope ? scope.collection("messages").doc(targetId) : db.collection("guild_notices").doc(targetId);
        const content = (await tx.get(ref)).data();
        if (!content || !roomScope && content.groupId !== scope.id) fail("not-found", "Message is unavailable.");
        targetId = roomScope ? content.senderId : content.authorId;
        if (roomScope) {
          tx.update(ref, { text: "訊息已移除", type: "text", mentionUid: FieldValue.delete(),
            replyTo: FieldValue.delete(), moderated: true });
        } else {
          tx.delete(ref);
        }
      } else {
        if (targetId === uid || !scopeData.memberIds.includes(targetId)) fail("invalid-argument", "Select another member.");
        if (input.operation === "mute") {
          if (!muteMinutes.has(input.minutes)) fail("invalid-argument", "Invalid mute duration.");
          const until = Timestamp.fromMillis(instant.getTime() + 60_000 * input.minutes);
          tx.set(scope.collection("safety_mutes").doc(targetId), { userId: targetId, until });
        } else {
          if (roomScope) {
            const member = scope.collection("members").doc(targetId);
            const current = await tx.get(member);
            if (current.data()?.approvalStatus !== "pending") {
              tx.set(scope.collection("removed").doc(targetId), {
                userId: targetId, removedAt: Timestamp.fromDate(instant),
              });
            }
            tx.delete(member);
          } else {
            const projection = db.collection("relationship_memberships").doc("group--" + scope.id + "--" + targetId);
            const membership = await tx.get(projection);
            if (membership.exists) tx.update(projection, { status: "ended", activeUntil: now, endedBy: uid, updatedAt: now });
            tx.delete(scope.collection("member_summaries").doc(targetId));
            tx.delete(scope.collection("challenges").doc("current").collection("participants").doc(targetId));
          }
          tx.update(scope, {
            memberIds: FieldValue.arrayRemove(targetId), updatedAt: now,
            ...(roomScope ? { lastRemovedMemberId: targetId } : { lastMembershipChange: { type: "member_removed", memberId: targetId, by: uid, at: now } }),
          });
        }
      }
      tx.create(audit.doc(), {
        schemaVersion: 1, actorUserId: uid, actorPrincipalId: uid, action: "safety." + input.operation,
        targetId: scope.id, safetyTargetId: targetId, scopeType: input.scope, reason, createdAt: now,
      });
      return {};
    });
  };
}

const assert = require("node:assert/strict");

const projectId = "nudge-discipline-app";
const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST;
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;

if (!firestoreHost || !authHost) {
  console.log(
    "Firestore group dissolve rules test skipped: emulators are not enabled.",
  );
  process.exit(0);
}

const firestoreBase =
  `http://${firestoreHost}/v1/projects/${projectId}` +
  "/databases/(default)/documents";
const commitUrl =
  `http://${firestoreHost}/v1/projects/${projectId}` +
  "/databases/(default)/documents:commit";

function valueOf(value) {
  if (value === null) return { nullValue: null };
  if (typeof value === "string") return { stringValue: value };
  if (typeof value === "boolean") return { booleanValue: value };
  if (Number.isInteger(value)) return { integerValue: String(value) };
  if (typeof value === "number") return { doubleValue: value };
  if (Array.isArray(value)) {
    return { arrayValue: { values: value.map(valueOf) } };
  }
  return { mapValue: { fields: fieldsOf(value) } };
}

function fieldsOf(data) {
  return Object.fromEntries(
    Object.entries(data).map(([key, value]) => [key, valueOf(value)]),
  );
}

function documentName(path) {
  return `projects/${projectId}/databases/(default)/documents/${path}`;
}

async function signUp(label) {
  const response = await fetch(
    `http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-key`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: `${label}-${Date.now()}@example.test`,
        password: "correct-horse-battery-staple",
        returnSecureToken: true,
      }),
    },
  );
  assert.equal(response.status, 200, await response.clone().text());
  return response.json();
}

async function request(path, token, options = {}) {
  return fetch(`${firestoreBase}/${path}`, {
    ...options,
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      ...(options.headers || {}),
    },
  });
}

async function createDoc(path, data, token) {
  return request(path, token, {
    method: "PATCH",
    body: JSON.stringify({ fields: fieldsOf(data) }),
  });
}

async function commit(writes, token) {
  return fetch(commitUrl, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({ writes }),
  });
}

function createWrite(path, data) {
  return {
    update: { name: documentName(path), fields: fieldsOf(data) },
    currentDocument: { exists: false },
  };
}

function updateWrite(path, data, fieldPaths = Object.keys(data)) {
  return {
    update: { name: documentName(path), fields: fieldsOf(data) },
    updateMask: { fieldPaths },
    currentDocument: { exists: true },
  };
}

function deleteWrite(path) {
  return {
    delete: documentName(path),
    currentDocument: { exists: true },
  };
}


function relationshipMembership({
  scopeType = "group",
  scopeId,
  scopeName,
  userId,
  role,
  status = "active",
  now,
  endedBy,
}) {
  const membershipId = `${scopeType}--${scopeId}--${userId}`;
  return {
    schemaVersion: 1,
    membershipId,
    scopeType,
    scopeId,
    scopeName,
    userId,
    role,
    status,
    createdAt: now,
    updatedAt: now,
    ...(status === "active" ? { activeFrom: now } : {}),
    ...(status === "ended"
      ? { activeUntil: now, endedBy: endedBy || userId }
      : {}),
  };
}

function publicProfile(userId, now) {
  const nudgeId = `NDG_${userId}`;
  return {
    schemaVersion: 1,
    userId,
    username: nudgeId,
    myNudgeId: nudgeId,
    nickname: "測試使用者",
    signature: "公開資料不含任務與健康明細",
    avatarProfile: {
      skinToneIndex: 0,
      faceShapeIndex: 0,
      hairStyleIndex: 0,
      hairColorIndex: 0,
      eyeStyleIndex: 0,
      eyebrowStyleIndex: 0,
      mouthStyleIndex: 0,
      outfitStyleIndex: 0,
      outfitColorIndex: 0,
      accessoryIndex: 0,
      backgroundColorIndex: 0,
      avatarIconIndex: 0,
    },
    accentColor: "purple",
    planetCount: 0,
    familyRole: "personal",
    profileTitleBadgeKey: "",
    unlockedBadgeDates: {},
    updatedAt: now,
  };
}


async function run() {
  const owner = await signUp("solo-owner-" + Date.now());
  const now = "2026-12-08T00:00:00.000Z";
  let response = await createDoc(`users/${owner.localId}`, { username: `NDG_${owner.localId}`, userRole: "individual" }, owner.idToken);
  assert.equal(response.status, 200, await response.clone().text());
  response = await createDoc(`public_profiles/${owner.localId}`, publicProfile(owner.localId, now), owner.idToken);
  assert.equal(response.status, 200, await response.clone().text());

  const groupId = "GRP-SOLO-" + Date.now();
  const groupName = "獨自團";
  const membershipPath = `relationship_memberships/group--${groupId}--${owner.localId}`;
  response = await commit([
    createWrite(`groups/${groupId}`, { id: groupId, name: groupName, ownerId: owner.localId,
      memberIds: [owner.localId], status: "active", createdAt: now, updatedAt: now }),
    createWrite(membershipPath, relationshipMembership({ scopeId: groupId, scopeName: groupName, userId: owner.localId, role: "manager", now })),
  ], owner.idToken);
  assert.equal(response.status, 200, await response.clone().text());

  // The web page's dissolve transaction: delete the group, end the membership
  // (merged over the active record), and clear the owner's summary and
  // challenge participation, which they never created.
  const ended = { ...relationshipMembership({ scopeId: groupId, scopeName: groupName, userId: owner.localId, role: "manager", status: "ended", now }), activeFrom: now };
  response = await commit([
    { delete: documentName(`groups/${groupId}`) },
    { update: { name: documentName(membershipPath), fields: fieldsOf(ended) } },
    { delete: documentName(`groups/${groupId}/member_summaries/${owner.localId}`) },
    { delete: documentName(`groups/${groupId}/challenges/current/participants/${owner.localId}`) },
  ], owner.idToken);
  assert.equal(response.status, 200, "A lone owner can dissolve their group: " + await response.clone().text());

  response = await request(`groups/${groupId}`, owner.idToken);
  assert.equal(response.status, 404, "The dissolved group is gone");
  console.log("Firestore group dissolve rules test passed.");
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

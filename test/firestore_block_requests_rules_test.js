const assert = require("node:assert/strict");

const projectId = "nudge-discipline-app";
const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST;
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;

if (!firestoreHost || !authHost) {
  console.log(
    "Firestore block rules test skipped: emulators are not enabled.",
  );
  process.exit(0);
}

const firestoreBase =
  `http://${firestoreHost}/v1/projects/${projectId}` +
  "/databases/(default)/documents";
const runQueryUrl =
  `http://${firestoreHost}/v1/projects/${projectId}` +
  "/databases/(default)/documents:runQuery";
const commitUrl =
  `http://${firestoreHost}/v1/projects/${projectId}` +
  "/databases/(default)/documents:commit";

function valueOf(value) {
  if (typeof value === "string") return { stringValue: value };
  if (typeof value === "boolean") return { booleanValue: value };
  throw new TypeError(`Unsupported test value: ${typeof value}`);
}

function fieldsOf(data) {
  return Object.fromEntries(
    Object.entries(data).map(([key, value]) => [key, valueOf(value)]),
  );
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

function documentName(path) {
  return `projects/${projectId}/databases/(default)/documents/${path}`;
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


async function run() {
  const tag = Date.now();
  const alice = await signUp("block-alice-" + tag);
  const bob = await signUp("block-bob-" + tag);
  for (const account of [alice, bob]) {
    const response = await createDoc(`users/${account.localId}`,
      { username: `NDG_${account.localId}`, userRole: "individual" }, account.idToken);
    assert.equal(response.status, 200, await response.clone().text());
  }
  // Bob blocked Alice: the service records it on Alice's safety record as blockedBy.
  let response = await fetch(`${firestoreBase}/social_safety/${alice.localId}`, {
    method: "PATCH",
    headers: { authorization: "Bearer owner", "content-type": "application/json" },
    body: JSON.stringify({ fields: { userId: { stringValue: alice.localId },
      blockedBy: { arrayValue: { values: [{ stringValue: bob.localId }] } } } }),
  });
  assert.equal(response.status, 200, await response.clone().text());

  response = await createDoc(`friend_requests/req_${alice.localId}_${bob.localId}`, {
    senderId: alice.localId, senderNudgeId: `NDG_${alice.localId}`, senderName: "Alice",
    receiverId: bob.localId, receiverNudgeId: `NDG_${bob.localId}`, receiverName: "Bob",
    status: "pending", createdAt: "2026-12-11T00:00:00.000Z",
  }, alice.idToken);
  assert.equal(response.status, 403, "Someone who was blocked cannot send a friend request");

  response = await createDoc(`friend_requests/req_${bob.localId}_${alice.localId}`, {
    senderId: bob.localId, senderNudgeId: `NDG_${bob.localId}`, senderName: "Bob",
    receiverId: alice.localId, receiverNudgeId: `NDG_${alice.localId}`, receiverName: "Alice",
    status: "pending", createdAt: "2026-12-11T00:00:00.000Z",
  }, bob.idToken);
  assert.equal(response.status, 200, "The person who blocked can still choose to send one: " + await response.clone().text());
  console.log("Firestore block rules test passed.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

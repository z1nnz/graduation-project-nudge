const assert = require("node:assert/strict");

const projectId = "nudge-discipline-app";
const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST;
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;

if (!firestoreHost || !authHost) {
  console.log(
    "Firestore public profile achievement rules test skipped: emulators are not enabled.",
  );
  process.exit(0);
}

const firestoreBase =
  `http://${firestoreHost}/v1/projects/${projectId}` +
  "/databases/(default)/documents";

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

// Full-document write, like the App and Web `.set(publicProfile)` calls.
async function setDoc(path, data, token) {
  return fetch(`${firestoreBase}/${path}`, {
    method: "PATCH",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({ fields: fieldsOf(data) }),
  });
}

async function expectStatus(promise, status, message) {
  const response = await promise;
  assert.equal(response.status, status, `${message}: ${await response.text()}`);
}

function publicProfile(userId, overrides = {}) {
  const nudgeId = `NDG_${userId}`;
  return {
    schemaVersion: 1,
    userId,
    username: nudgeId,
    myNudgeId: nudgeId,
    nickname: "成就測試",
    signature: "",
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
    updatedAt: "2026-12-07T00:00:00.000Z",
    ...overrides,
  };
}

async function run() {
  const player = await signUp("achievement-player");
  const legacy = await signUp("achievement-legacy");
  const uid = player.localId;
  const path = `public_profiles/${uid}`;
  const token = player.idToken;
  // Dart `DateTime.now().toIso8601String()` (local, microseconds, no zone).
  const appDate = "2026-12-01T21:04:05.123456";
  const webDate = "2026-12-02T08:00:00.000Z";

  await expectStatus(
    setDoc(path, publicProfile(uid, { planetCount: 9999 }), token),
    403,
    "Creating a public profile with 9999 planets is rejected",
  );
  await expectStatus(
    setDoc(
      path,
      publicProfile(uid, { unlockedBadgeDates: { legendary_hacker: webDate } }),
      token,
    ),
    403,
    "Creating a public profile with a badge outside the catalog is rejected",
  );
  await expectStatus(
    setDoc(
      path,
      publicProfile(uid, { profileTitleBadgeKey: "room_leader" }),
      token,
    ),
    403,
    "Creating a public profile wearing a title that is not unlocked is rejected",
  );

  await expectStatus(
    setDoc(
      path,
      publicProfile(uid, {
        planetCount: 2,
        unlockedBadgeDates: { task_starter: appDate },
        profileTitleBadgeKey: "task_starter",
      }),
      token,
    ),
    200,
    "A normal public profile can be created",
  );

  await expectStatus(
    setDoc(
      path,
      publicProfile(uid, {
        planetCount: 9999,
        unlockedBadgeDates: { task_starter: appDate },
        profileTitleBadgeKey: "task_starter",
      }),
      token,
    ),
    403,
    "Raising the public planet count to 9999 is rejected",
  );
  await expectStatus(
    setDoc(
      path,
      publicProfile(uid, {
        planetCount: 7,
        unlockedBadgeDates: { task_starter: appDate },
        profileTitleBadgeKey: "task_starter",
      }),
      token,
    ),
    403,
    "More planets than the six-planet reward pool is rejected",
  );
  await expectStatus(
    setDoc(
      path,
      publicProfile(uid, {
        planetCount: 2,
        unlockedBadgeDates: { task_starter: appDate, legendary_hacker: webDate },
        profileTitleBadgeKey: "task_starter",
      }),
      token,
    ),
    403,
    "Adding a badge outside the catalog is rejected",
  );
  await expectStatus(
    setDoc(
      path,
      publicProfile(uid, {
        planetCount: 2,
        unlockedBadgeDates: { task_starter: appDate, room_leader: true },
        profileTitleBadgeKey: "task_starter",
      }),
      token,
    ),
    403,
    "A badge without an ISO unlock time is rejected",
  );
  await expectStatus(
    setDoc(
      path,
      publicProfile(uid, {
        planetCount: 2,
        unlockedBadgeDates: { task_starter: appDate },
        profileTitleBadgeKey: "room_leader",
      }),
      token,
    ),
    403,
    "Equipping the title of a badge that is not unlocked is rejected",
  );
  await expectStatus(
    setDoc(
      path,
      publicProfile(uid, {
        planetCount: 2,
        unlockedBadgeDates: {},
        profileTitleBadgeKey: "task_starter",
      }),
      token,
    ),
    403,
    "Removing a badge while still wearing its title is rejected",
  );

  await expectStatus(
    setDoc(
      path,
      publicProfile(uid, {
        nickname: "新暱稱",
        planetCount: 6,
        unlockedBadgeDates: {
          task_starter: appDate,
          room_leader: webDate,
          focus_streak: "2026-12-03T10:00:00+08:00",
        },
        profileTitleBadgeKey: "room_leader",
      }),
      token,
    ),
    200,
    "Earned planets and badges, and an unlocked title, can be saved",
  );
  await expectStatus(
    setDoc(
      path,
      publicProfile(uid, {
        planetCount: 6,
        unlockedBadgeDates: {
          task_starter: appDate,
          room_leader: webDate,
          focus_streak: "2026-12-03T10:00:00+08:00",
        },
        profileTitleBadgeKey: "",
      }),
      token,
    ),
    200,
    "A title can be taken off",
  );

  // A profile written before this rule (by an admin backfill, seed data or an
  // older client) may already hold values outside the catalog. Its owner can
  // still save unrelated edits, but cannot push those values further.
  const legacyPath = `public_profiles/${legacy.localId}`;
  const legacyAchievements = {
    planetCount: 12,
    unlockedBadgeDates: { task_starter: "2026-05-23", streak_hero: "2026-05-24" },
    profileTitleBadgeKey: "streak_hero",
  };
  await expectStatus(
    setDoc(legacyPath, publicProfile(legacy.localId, legacyAchievements), "owner"),
    200,
    "The emulator admin token seeds a legacy profile",
  );
  await expectStatus(
    setDoc(
      legacyPath,
      publicProfile(legacy.localId, {
        ...legacyAchievements,
        nickname: "舊帳號改名",
      }),
      legacy.idToken,
    ),
    200,
    "A legacy profile can still change its nickname",
  );
  await expectStatus(
    setDoc(
      legacyPath,
      publicProfile(legacy.localId, {
        ...legacyAchievements,
        unlockedBadgeDates: {
          ...legacyAchievements.unlockedBadgeDates,
          room_social: appDate,
        },
      }),
      legacy.idToken,
    ),
    200,
    "A legacy profile can add a newly earned catalog badge",
  );
  await expectStatus(
    setDoc(
      legacyPath,
      publicProfile(legacy.localId, {
        ...legacyAchievements,
        planetCount: 9999,
      }),
      legacy.idToken,
    ),
    403,
    "A legacy profile cannot raise its planet count further",
  );
  await expectStatus(
    setDoc(
      legacyPath,
      publicProfile(legacy.localId, {
        ...legacyAchievements,
        planetCount: 3,
        profileTitleBadgeKey: "streak_hero_2",
      }),
      legacy.idToken,
    ),
    403,
    "A legacy profile cannot switch to another unknown title",
  );

  console.log("Firestore public profile achievement rules test passed.");
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});

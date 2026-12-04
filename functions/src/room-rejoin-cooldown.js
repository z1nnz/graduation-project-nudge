import { HttpsError } from "firebase-functions/v2/https";

const cooldownMs = 24 * 60 * 60 * 1000;

export function assertRoomRejoinAllowed(removal, now) {
  const removedAt = removal.data()?.removedAt;
  if (removedAt && removedAt.toMillis() + cooldownMs > now.getTime()) {
    throw new HttpsError("permission-denied", "遭房主移出後，24 小時內無法重新加入這個房間");
  }
}

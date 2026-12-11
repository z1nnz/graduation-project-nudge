(function (root) {
  "use strict";

  const maxParticipants = 8;
  const heartbeatTimeoutMs = 120_000;

  function shouldOffer(selfUid, peerUid) {
    return typeof selfUid === "string" && typeof peerUid === "string" && selfUid < peerUid;
  }

  function heartbeatExpired(updatedAt, now = Date.now()) {
    const ms = updatedAt?.toMillis?.();
    return !Number.isFinite(ms) || now - ms >= heartbeatTimeoutMs;
  }

  // Your own seat is yours to take back if this page already left it or it stopped beating.
  function ownSeatReclaimable(seat, leftJoins = [], now = Date.now()) {
    if (!seat) return true;
    return leftJoins.includes(seat.joinedAt) || heartbeatExpired(seat.updatedAt, now);
  }

  const api = Object.freeze({ maxParticipants, heartbeatTimeoutMs, shouldOffer, heartbeatExpired, ownSeatReclaimable });
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.NudgeVoiceRoomCore = api;
})(globalThis);

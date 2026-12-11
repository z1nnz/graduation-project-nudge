(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.NudgePersonalFocus = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  // One personal focus round: which minutes are allowed, how much time is left
  // (from a deadline, not from counting ticks) and where it is kept across reloads.
  const allowed = [25, 50];
  const key = uid => "nudge_focus_round_v1:" + uid;

  function parseMinutes(value) {
    const minutes = Number.parseInt(value, 10);
    return allowed.includes(minutes) ? minutes : 25;
  }

  function secondsLeft(round, now = Date.now()) {
    if (round?.state === "active") return Math.max(0, Math.ceil((Number(round.endsAt) - now) / 1000));
    return Math.max(0, Math.round(Number(round?.timeLeft) || 0));
  }

  function load(storage, uid) {
    if (!uid) return null;
    try {
      const saved = JSON.parse(storage.getItem(key(uid)) || "null");
      return saved && typeof saved.sessionId === "string" && allowed.includes(saved.focusMins) ? saved : null;
    } catch {
      return null;
    }
  }

  function save(storage, uid, round) {
    if (uid) try { storage.setItem(key(uid), JSON.stringify(round)); } catch { /* storage full or blocked */ }
  }

  function clear(storage, uid) {
    if (uid) try { storage.removeItem(key(uid)); } catch { /* ignore */ }
  }

  return { parseMinutes, secondsLeft, load, save, clear };
});

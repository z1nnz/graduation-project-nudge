(function(root) {
  'use strict';
  // Pure rules for the Web companion town: movement, doors, unlocks and
  // break tickets. No DOM access, so Node tests can load it directly.

  const TICKET_WINDOW_MS = 2 * 60 * 60 * 1000;
  const MAX_TICKETS = 2;
  const FOCUS_TYPES = new Set(['focus', 'study']);

  /** Break tickets from Cloud-confirmed focus receipts (newest first). */
  function breakTickets(receipts, nowMs, usedIds) {
    const used = new Set(usedIds || []);
    return (receipts || [])
      .filter(r => r && FOCUS_TYPES.has(r.activityType) && Number(r.acceptedMetric) >= 25)
      .map(r => ({
        receiptId: r.receiptId,
        minutes: Number(r.acceptedMetric) >= 50 ? 10 : 5,
        verifiedAtMs: Date.parse(r.verifiedAt),
      }))
      .filter(t => Number.isFinite(t.verifiedAtMs) && !used.has(t.receiptId))
      .map(t => ({ ...t, expiresAt: t.verifiedAtMs + TICKET_WINDOW_MS }))
      .filter(t => t.verifiedAtMs <= nowMs && t.expiresAt > nowMs)
      .sort((a, b) => b.verifiedAtMs - a.verifiedAtMs)
      .slice(0, MAX_TICKETS)
      .map(({ receiptId, minutes, expiresAt }) => ({ receiptId, minutes, expiresAt }));
  }

  function hits(p, r, radius) {
    return p.x + radius > r.x && p.x - radius < r.x + r.w &&
      p.y + radius > r.y && p.y - radius < r.y + r.h;
  }

  /** Move by dir*speed*dt, axis by axis so the player slides along walls. */
  function step(pos, dir, dt, speed, blockers, bounds, radius) {
    const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
    let { x, y } = pos;
    const nx = clamp(x + dir.x * speed * dt, bounds.x + radius, bounds.x + bounds.w - radius);
    if (!blockers.some(b => hits({ x: nx, y }, b, radius))) x = nx;
    else if (dir.x > 0) x = Math.min(x, Math.min(...blockers.filter(b => hits({ x: nx, y }, b, radius)).map(b => b.x)) - radius);
    else if (dir.x < 0) x = Math.max(x, Math.max(...blockers.filter(b => hits({ x: nx, y }, b, radius)).map(b => b.x + b.w)) + radius);
    const ny = clamp(y + dir.y * speed * dt, bounds.y + radius, bounds.y + bounds.h - radius);
    if (!blockers.some(b => hits({ x, y: ny }, b, radius))) y = ny;
    return { x, y };
  }

  function nearestDoor(pos, buildings, reach) {
    let best = null;
    let bestDistance = reach;
    for (const b of buildings || []) {
      const d = Math.hypot(b.door.x - pos.x, b.door.y - pos.y);
      if (d <= bestDistance) { best = b; bestDistance = d; }
    }
    return best;
  }

  function isUnlocked(building, level) {
    return !building.minLevel || Number(level) >= building.minLevel;
  }

  /** Unit direction toward a click target, or null once within stopDistance. */
  function directionTo(from, to, stopDistance) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const d = Math.hypot(dx, dy);
    if (d <= stopDistance) return null;
    return { x: Math.round(dx / d * 1000) / 1000, y: Math.round(dy / d * 1000) / 1000 };
  }

  /** Does the segment cross the interior of a collision rectangle? */
  function crossesRect(from, to, rect) {
    let enter = 0;
    let exit = 1;
    for (const [axis, size] of [['x', 'w'], ['y', 'h']]) {
      const delta = to[axis] - from[axis];
      const low = rect[axis];
      const high = low + rect[size];
      if (!delta) {
        if (from[axis] <= low || from[axis] >= high) return false;
        continue;
      }
      const a = (low - from[axis]) / delta;
      const b = (high - from[axis]) / delta;
      enter = Math.max(enter, Math.min(a, b));
      exit = Math.min(exit, Math.max(a, b));
      if (enter >= exit) return false;
    }
    return true;
  }

  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  /** Plan once per tap. Obstacle corners form detours for a player of this radius. */
  function walkPath(from, target, blockers, bounds, radius) {
    const clamp = p => ({
      x: Math.min(Math.max(p.x, bounds.x + radius), bounds.x + bounds.w - radius),
      y: Math.min(Math.max(p.y, bounds.y + radius), bounds.y + bounds.h - radius),
    });
    const clear = p => !blockers.some(b => hits(p, b, radius));
    const walls = blockers.map(b => ({
      x: b.x - radius, y: b.y - radius, w: b.w + radius * 2, h: b.h + radius * 2,
    }));
    const visible = (a, b) => !walls.some(wall => crossesRect(a, b, wall));
    const goal = clamp(target);
    if (clear(goal) && visible(from, goal)) return [goal];

    const corners = [];
    const approaches = [];
    for (const wall of walls) {
      const left = wall.x - 1, top = wall.y - 1;
      const right = wall.x + wall.w + 1, bottom = wall.y + wall.h + 1;
      corners.push({ x: left, y: top }, { x: right, y: top },
        { x: left, y: bottom }, { x: right, y: bottom });
      if (hits(goal, wall, 0)) {
        approaches.push({ x: left, y: goal.y }, { x: right, y: goal.y },
          { x: goal.x, y: top }, { x: goal.x, y: bottom });
      }
    }

    const goals = (clear(goal) ? [goal] : [...approaches, ...corners].map(clamp).filter(clear))
      .sort((a, b) => distance(a, goal) - distance(b, goal));
    if (!goals.length) return [];

    const points = [from, ...goals, ...corners.map(clamp).filter(clear)];
    const cost = points.map(() => Infinity);
    const prev = points.map(() => -1);
    const visited = new Set();
    cost[0] = 0;
    for (;;) {
      let current = -1;
      for (let i = 0; i < points.length; i++) {
        if (!visited.has(i) && cost[i] < (current < 0 ? Infinity : cost[current])) current = i;
      }
      if (current < 0 || current === 1) break;
      visited.add(current);
      for (let i = 1; i < points.length; i++) {
        if (visited.has(i)) continue;
        const next = cost[current] + distance(points[current], points[i]);
        if (next < cost[i] && visible(points[current], points[i])) {
          cost[i] = next;
          prev[i] = current;
        }
      }
    }
    let end = goals.findIndex((_, i) => Number.isFinite(cost[i + 1])) + 1;
    const path = [];
    while (end > 0) {
      path.unshift(points[end]);
      end = prev[end];
    }
    return path;
  }

  const api = { breakTickets, step, nearestDoor, isUnlocked, directionTo, walkPath };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NudgeTownCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

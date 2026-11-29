// Parts: everything the player can build with, and how new pieces join
// what is already there. A beam end snaps to a nearby joint; a new piece
// welds to whatever it touches. Nothing here draws anything.

import { MAX_BEAM_LEN, MIN_BEAM_LEN, PARTS, SNAP_DIST, WELD_DIST, WORLD } from './config.js';

export function makeParts(phys) {
  const list = [];

  function nearestParticle(x, y, maxDist, except = null) {
    let best = null;
    let bestD = maxDist;
    for (const p of phys.particles) {
      if (p.fallen || p === except) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  // Weld a fresh particle to up to two nearby joints it touches. Points
  // closer than 2px are skipped: a weld with a near-zero rest length
  // would snap the instant anything moves, and coincident corners (a
  // crate stacked exactly on another) rest on each other by gravity,
  // not by glue.
  function weldToNeighbours(p) {
    const made = [];
    const near = phys.particles
      .filter((q) => {
        if (q === p || q.fallen) return false;
        const d = Math.hypot(q.x - p.x, q.y - p.y);
        return d >= 2 && d <= WELD_DIST;
      })
      .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))
      .slice(0, 2);
    for (const q of near) {
      made.push(phys.addStick(p, q, 'weld'));
    }
    return made;
  }

  function register(kind, particles, sticks) {
    const part = { kind, particles, sticks };
    // The part owns its sticks, so erasing it kills exactly those —
    // a joint it shares with another part (stacked crates, a beam end
    // snapped to a joint) survives for the other part.
    for (const s of sticks) s.owner = part;
    list.push(part);
    return part;
  }

  function placeBeam(kind, x1, y1, x2, y2) {
    let dx = x2 - x1;
    let dy = y2 - y1;
    let len = Math.hypot(dx, dy);
    if (len < MIN_BEAM_LEN) return null;
    if (len > MAX_BEAM_LEN) {
      const k = MAX_BEAM_LEN / len;
      x2 = x1 + dx * k;
      y2 = y1 + dy * k;
      len = MAX_BEAM_LEN;
    }
    const def = PARTS[kind];
    const a = nearestParticle(x1, y1, SNAP_DIST) ?? phys.addParticle(kind, x1, y1, def.mass, def.radius);
    const b = nearestParticle(x2, y2, SNAP_DIST) ?? phys.addParticle(kind, x2, y2, def.mass, def.radius);
    if (a === b) return null;
    const stick = phys.addStick(a, b, kind);
    const welds = [];
    // A fresh endpoint welds to what it touches, so beams join the build.
    if (a.invMass > 0) welds.push(...weldToNeighbours(a));
    if (b.invMass > 0) welds.push(...weldToNeighbours(b));
    return register(kind, [a, b], [stick, ...welds]);
  }

  function placeCrate(x, y) {
    const def = PARTS.crate;
    const half = def.size / 2;
    // A corner that lands within 3px of an existing joint shares that
    // joint: crates stacked exactly on each other become one rigid
    // structure instead of two piles sliding on point contacts.
    const cornerAt = (cx, cy) => {
      const shared = nearestParticle(cx, cy, 3);
      return shared ?? phys.addParticle('crate', cx, cy, def.mass, def.radius);
    };
    const corners = [
      cornerAt(x - half, y - half),
      cornerAt(x + half, y - half),
      cornerAt(x + half, y + half),
      cornerAt(x - half, y + half),
    ];
    const sticks = [
      phys.addStick(corners[0], corners[1], 'crate'),
      phys.addStick(corners[1], corners[2], 'crate'),
      phys.addStick(corners[2], corners[3], 'crate'),
      phys.addStick(corners[3], corners[0], 'crate'),
      phys.addStick(corners[0], corners[2], 'crate'),
      phys.addStick(corners[1], corners[3], 'crate'),
    ];
    for (const c of corners) sticks.push(...weldToNeighbours(c));
    return register('crate', corners, sticks);
  }

  function placeBall(kind, x, y) {
    const def = PARTS[kind];
    const p = phys.addParticle(kind, x, y, def.mass, def.radius);
    const welds = weldToNeighbours(p);
    return register(kind, [p], welds);
  }

  function placeRope(x1, y1, x2, y2) {
    const def = PARTS.rope;
    const segments = 5;
    const pts = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      pts.push(phys.addParticle('rope', x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, def.mass, def.radius));
    }
    const sticks = [];
    for (let i = 0; i < segments; i++) sticks.push(phys.addStick(pts[i], pts[i + 1], 'rope'));
    // The rope's ends tie onto whatever they touch.
    sticks.push(...weldToNeighbours(pts[0]));
    sticks.push(...weldToNeighbours(pts[segments]));
    return register('rope', pts, sticks);
  }

  function placeAnchor(x, y) {
    const def = PARTS.anchor;
    const p = phys.addParticle('anchor', x, y, def.mass, def.radius, true);
    return register('anchor', [p], []);
  }

  // The one-call placer the game, the tests and the staged shots share.
  function place(kind, x, y, x2, y2) {
    if (list.length >= WORLD.maxParts) return null;
    switch (kind) {
      case 'beam':
      case 'steel':
        return placeBeam(kind, x, y, x2 ?? x + 60, y2 ?? y);
      case 'crate':
      case 'block':
        return placeCrate(x, y);
      case 'wheel':
      case 'boulder':
        return placeBall(kind, x, y);
      case 'rope':
        return placeRope(x, y, x2 ?? x + 80, y2 ?? y);
      case 'anchor':
        return placeAnchor(x, y);
      default:
        return null;
    }
  }

  // Distance from a click to a part's SHAPE (not just its joints): a crate
  // is a square, a beam/rope is a polyline, a ball is a disc. Clicking the
  // middle of a crate must erase it — its corners are 34px from the centre.
  function distanceToSegment(px, py, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    let t = len2 === 0 ? 0 : ((px - a.x) * dx + (py - a.y) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (a.x + dx * t), py - (a.y + dy * t));
  }

  function distanceToPart(part, x, y) {
    const pts = part.particles.filter((p) => !p.fallen);
    if (pts.length === 0) return Infinity;
    if (part.kind === 'crate' || part.kind === 'block') {
      const cx = pts.reduce((a, p) => a + p.x, 0) / pts.length;
      const cy = pts.reduce((a, p) => a + p.y, 0) / pts.length;
      const half = PARTS.crate.size / 2;
      const dx = Math.max(Math.abs(x - cx) - half, 0);
      const dy = Math.max(Math.abs(y - cy) - half, 0);
      return Math.hypot(dx, dy);
    }
    if (part.kind === 'beam' || part.kind === 'steel' || part.kind === 'rope') {
      let best = Infinity;
      for (let i = 0; i + 1 < pts.length; i++) {
        best = Math.min(best, distanceToSegment(x, y, pts[i], pts[i + 1]));
      }
      return best;
    }
    const p = pts[0];
    const def = PARTS[part.kind];
    return Math.max(0, Math.hypot(x - p.x, y - p.y) - (def ? def.radius : 0));
  }

  function eraseAt(x, y) {
    let best = null;
    let bestD = 26;
    for (const part of list) {
      const d = distanceToPart(part, x, y);
      if (d < bestD) {
        bestD = d;
        best = part;
      }
    }
    if (!best) return false;
    phys.killSticksOf(best);
    // A joint shared with another part stays: only particles no other
    // part uses are removed.
    for (const p of best.particles) {
      const stillUsed = list.some((other) => other !== best && other.particles.includes(p));
      if (!stillUsed) phys.removeParticle(p);
    }
    list.splice(list.indexOf(best), 1);
    return true;
  }

  function clear() {
    // The physics world is cleared first (see Physics.clear); the parts
    // list just forgets the records — their particles are already gone.
    list.length = 0;
  }

  return { list, place, eraseAt, clear, get count() { return list.length; } };
}

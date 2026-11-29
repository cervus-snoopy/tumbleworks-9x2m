// Verlet physics for TUMBLEWORKS: particles joined by breakable sticks.
// Nothing here knows about challenges or the UI — it only moves points,
// holds distances, breaks what is stretched too far and reports integrity.

import { BREAK_STRAIN, CONSTRAINT_PASSES, GRAVITY, STIFFNESS, SUBSTEPS } from './config.js';

let nextId = 1;

export class Physics {
  constructor(ground) {
    // ground: { y, hasGround(x) } — the chasm is a hole in hasGround.
    this.ground = ground;
    this.particles = [];
    this.sticks = [];
    this.time = 0;
    this.onBreak = null;
    this.quakeTime = -1;
  }

  addParticle(kind, x, y, invMass, radius, pinned = false) {
    const p = {
      id: nextId++,
      kind,
      x,
      y,
      px: x,
      py: y,
      invMass: pinned ? 0 : invMass,
      radius,
      pinned,
      fallen: false,
    };
    this.particles.push(p);
    return p;
  }

  addStick(a, b, kind, owner = null) {
    const rest = Math.hypot(a.x - b.x, a.y - b.y);
    const s = {
      a,
      b,
      rest,
      kind,
      strain: 0,
      dead: false,
      // True when the stick was removed with its part (erased / fell away):
      // it no longer counts for or against integrity. A stick that SNAPPED
      // under strain stays counted — that is the damage the quake measures.
      removed: false,
      breakStrain: BREAK_STRAIN[kind] ?? 0.2,
      owner,
    };
    this.sticks.push(s);
    return s;
  }

  removeParticle(p) {
    p.fallen = true;
    for (const s of this.sticks) {
      if ((s.a === p || s.b === p) && !s.dead) {
        s.dead = true;
        s.removed = true;
      }
    }
  }

  // Mark every stick owned by one part dead AND removed (erasing a part
  // kills only its own sticks; welds and other parts' sticks survive).
  killSticksOf(owner) {
    for (const s of this.sticks) {
      if (s.owner === owner) {
        s.dead = true;
        s.removed = true;
      }
    }
  }

  // Drop the whole world: particles, sticks and timers. A new challenge
  // starts from nothing, so dead sticks from the old scene never count
  // against the new structure's integrity.
  clear() {
    this.particles = [];
    this.sticks = [];
    this.time = 0;
    this.quakeTime = -1;
  }

  aliveSticks() {
    return this.sticks.filter((s) => !s.dead);
  }

  integrity() {
    const counted = this.sticks.filter((s) => !s.removed);
    if (counted.length === 0) return 1;
    const alive = counted.reduce((n, s) => n + (s.dead ? 0 : 1), 0);
    return alive / counted.length;
  }

  startQuake() {
    this.quakeTime = 0;
  }

  stopQuake() {
    this.quakeTime = -1;
  }

  // One fixed step. opts: { gravityDir: 1 | -1, quake: { amp, freq, jitter, rng } | null }
  step(dt, opts = {}) {
    const gravityDir = opts.gravityDir ?? 1;
    const quake = opts.quake ?? null;
    const h = dt / SUBSTEPS;
    for (let s = 0; s < SUBSTEPS; s++) {
      this.time += h;
      if (this.quakeTime >= 0) this.quakeTime += h;
      this.integrate(h, gravityDir, quake);
      for (let i = 0; i < CONSTRAINT_PASSES; i++) this.satisfy(i === 0);
      this.collide();
      this.breakStrained();
    }
    // Anything that fell into the chasm and kept falling is gone for good.
    for (const p of this.particles) {
      if (!p.fallen && p.y > 900) this.removeParticle(p);
    }
  }

  integrate(h, gravityDir, quake) {
    const g = GRAVITY * gravityDir;
    let qx = 0;
    let qy = 0;
    if (quake && this.quakeTime >= 0) {
      const phase = 2 * Math.PI * quake.freq * this.quakeTime;
      qx = quake.amp * Math.sin(phase);
      qy = (quake.rng ? quake.rng() - 0.5 : 0) * quake.jitter;
    }
    for (const p of this.particles) {
      if (p.pinned || p.fallen) continue;
      const vx = (p.x - p.px) * 0.999;
      const vy = (p.y - p.py) * 0.999;
      p.px = p.x;
      p.py = p.y;
      p.x += vx + qx * h * h;
      p.y += vy + (g + qy) * h * h;
    }
  }

  satisfy(checkBreaks = false) {
    for (const s of this.sticks) {
      if (s.dead) continue;
      const { a, b } = s;
      if (a.fallen || b.fallen) continue;
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      // Ropes only pull when taut; they never push.
      if (s.kind === 'rope' && dist <= s.rest) continue;
      // Break on the FIRST pass only, before the solver has corrected
      // anything: this is the true dynamic strain the joint feels.
      // Checking after all passes would always read ~0, because the
      // solver has already pulled everything back to rest length.
      if (checkBreaks) {
        s.strain = (dist - s.rest) / s.rest;
        if (s.strain > s.breakStrain) {
          s.dead = true;
          if (this.onBreak) this.onBreak(s);
          continue;
        }
      }
      const diff = (dist - s.rest) / dist;
      const w = a.invMass + b.invMass;
      if (w === 0) continue;
      const fa = a.invMass / w;
      const fb = b.invMass / w;
      // Only part of the correction per pass: the structure flexes.
      dx *= diff * STIFFNESS;
      dy *= diff * STIFFNESS;
      if (!a.pinned) {
        a.x += dx * fa;
        a.y += dy * fa;
      }
      if (!b.pinned) {
        b.x -= dx * fb;
        b.y -= dy * fb;
      }
    }
  }

  collide() {
    const g = this.ground;
    for (const p of this.particles) {
      if (p.pinned || p.fallen) continue;
      // Ground (skipped over the chasm).
      if (p.y + p.radius > g.y && g.hasGround(p.x)) {
        const vy = p.y - p.py;
        p.y = g.y - p.radius;
        // Friction eats horizontal speed; a hard landing bounces a little.
        if (vy > 3) p.py = p.y + vy * 0.25;
        else p.py = p.y;
        if (this.quakeTime >= 0) {
          // During a quake the ground GRIPS: only a tenth of the
          // horizontal drag the solver imposed survives, so the base
          // stays put while the top is thrown — the structure must bend,
          // and a weak one breaks. Outside a quake, rolling friction
          // only (a cart has to roll).
          const hx = p.x - p.px;
          p.x = p.px + hx * 0.1;
          p.px = p.x - hx * 0.1;
        } else {
          p.px = p.x - (p.x - p.px) * 0.55;
        }
      }
      // Walls keep everything in the yard.
      if (p.x - p.radius < 0) {
        p.x = p.radius;
        p.px = p.x;
      }
      if (p.x + p.radius > 1280) {
        p.x = 1280 - p.radius;
        p.px = p.x;
      }
      if (p.y - p.radius < 0) {
        p.y = p.radius;
        p.py = p.y;
      }
    }
    // Circle-vs-circle pushes apart overlapping bodies. Points that
    // coincide exactly are left alone — they are a resting contact
    // (two crates stacked corner on corner), not a collision to resolve.
    const ps = this.particles;
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i];
      if (a.fallen) continue;
      for (let j = i + 1; j < ps.length; j++) {
        const b = ps[j];
        if (b.fallen) continue;
        const min = a.radius + b.radius;
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min) continue;
        const dist = Math.sqrt(d2);
        if (dist < 0.5) continue;
        const push = (min - dist) / dist;
        const w = a.invMass + b.invMass;
        if (w === 0) continue;
        dx *= push;
        dy *= push;
        const fa = a.invMass / w;
        const fb = b.invMass / w;
        if (!a.pinned) {
          a.x -= dx * fa;
          a.y -= dy * fa;
        }
        if (!b.pinned) {
          b.x += dx * fb;
          b.y += dy * fb;
        }
      }
    }
  }

  breakStrained() {
    for (const s of this.sticks) {
      if (s.dead) continue;
      const { a, b } = s;
      if (a.fallen || b.fallen) {
        s.dead = true;
        continue;
      }
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      s.strain = (dist - s.rest) / s.rest;
      if (s.strain > s.breakStrain) {
        s.dead = true;
        if (this.onBreak) this.onBreak(s);
      }
    }
  }
}

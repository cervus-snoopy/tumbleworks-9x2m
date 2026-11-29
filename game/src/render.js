// Rendering: everything the player sees is drawn here, on one 2D canvas.
// The world is a night yard — dark sky, far skyline, amber timber — drawn
// fresh every frame from the physics state, so a screenshot is always a
// true picture of the simulation, never a staged image.

import { COLORS, WORLD } from './config.js';
import { makeRng } from './rng.js';

// The skyline is fixed per seed so the backdrop never changes between runs.
function skyline(seed, count, minH, maxH) {
  const rng = makeRng(seed);
  const buildings = [];
  let x = -20;
  while (x < WORLD.width + 40) {
    const w = 60 + rng() * 90;
    const h = minH + rng() * (maxH - minH);
    buildings.push({ x, w, h });
    x += w + 8 + rng() * 30;
  }
  return buildings;
}

const FAR = skyline(11, 0, 90, 210);
const NEAR = skyline(23, 0, 40, 130);

export function drawWorld(ctx, game) {
  const { phys, parts, challenges, state } = game;
  const W = WORLD.width;
  const H = WORLD.height;
  const groundY = WORLD.groundY;

  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, COLORS.skyTop);
  sky.addColorStop(1, COLORS.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Far and near skylines.
  ctx.fillStyle = COLORS.skyline;
  for (const b of FAR) ctx.fillRect(b.x, groundY - b.h, b.w, b.h);
  ctx.fillStyle = '#161d33';
  for (const b of NEAR) ctx.fillRect(b.x, groundY - b.h, b.w, b.h);

  // Dotted yard grid.
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let gx = 150; gx < W; gx += 48) {
    for (let gy = 90; gy < groundY; gy += 48) {
      ctx.fillRect(gx, gy, 2, 2);
    }
  }

  // Sky line (tower mode) — the goal the player builds toward.
  if (state.challengeId === 'tower') {
    ctx.save();
    ctx.setLineDash([14, 10]);
    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(130, WORLD.skyLineY);
    ctx.lineTo(W, WORLD.skyLineY);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = COLORS.accent;
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('SKY LINE — build past this and hold 3s', W - 14, WORLD.skyLineY - 10);
  }

  // Ground, with a hole for the chasm in bridge mode.
  const chasm = state.challengeId === 'bridge' ? WORLD.chasm : null;
  ctx.fillStyle = COLORS.ground;
  if (!chasm) {
    ctx.fillRect(0, groundY, W, H - groundY);
  } else {
    ctx.fillRect(0, groundY, chasm.x0, H - groundY);
    ctx.fillRect(chasm.x1, groundY, W - chasm.x1, H - groundY);
    // Hazard stripes on both cliff edges.
    ctx.save();
    ctx.fillStyle = COLORS.accent;
    for (const edge of [chasm.x0 - 16, chasm.x1]) {
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(edge + i * 4, groundY - 4, 2, 6);
      }
    }
    ctx.restore();
  }
  ctx.fillStyle = COLORS.groundTop;
  ctx.fillRect(0, groundY, W, 3);
  if (chasm) {
    ctx.fillRect(0, groundY, chasm.x0, 3);
    ctx.fillRect(chasm.x1, groundY, W - chasm.x1, 3);
  }

  drawParts(ctx, phys, parts, game);
  drawBreakFlashes(ctx, game);
  drawGhost(ctx, game);
  drawBanners(ctx, game);
}

function drawParts(ctx, phys, parts, game) {
  // Sticks first (under the joints), grouped by kind for colour.
  for (const s of phys.sticks) {
    if (s.dead) continue;
    const { a, b } = s;
    if (a.fallen || b.fallen) continue;
    ctx.lineCap = 'round';
    if (s.kind === 'beam' || s.kind === 'crate') {
      ctx.strokeStyle = s.kind === 'beam' ? COLORS.beamEdge : COLORS.crateEdge;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.strokeStyle = s.kind === 'beam' ? COLORS.beam : COLORS.crate;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    } else if (s.kind === 'steel') {
      ctx.strokeStyle = COLORS.steelEdge;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.strokeStyle = COLORS.steel;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    } else if (s.kind === 'rope') {
      ctx.strokeStyle = COLORS.rope;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    } else if (s.kind === 'weld') {
      // Welds are joints, not beams: a short bright tick.
      ctx.strokeStyle = 'rgba(245,240,220,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    } else if (s.kind === 'cart') {
      ctx.strokeStyle = '#7d838f';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }

  // Bodies: crates as crossed squares, wheels and boulders as shaded discs.
  for (const part of parts.list) {
    if (part.kind === 'crate') {
      const [c0, c1, c2, c3] = part.particles;
      if (c0.fallen) continue;
      ctx.fillStyle = COLORS.crate;
      ctx.strokeStyle = COLORS.crateEdge;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(c0.x, c0.y);
      ctx.lineTo(c1.x, c1.y);
      ctx.lineTo(c2.x, c2.y);
      ctx.lineTo(c3.x, c3.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = COLORS.crateEdge;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(c0.x, c0.y);
      ctx.lineTo(c2.x, c2.y);
      ctx.moveTo(c1.x, c1.y);
      ctx.lineTo(c3.x, c3.y);
      ctx.stroke();
    } else if (part.kind === 'wheel' || part.kind === 'boulder' || part.kind === 'wrecker') {
      const p = part.particles[0];
      if (p.fallen) continue;
      const r = p.radius;
      const grad = ctx.createRadialGradient(p.x - r * 0.3, p.y - r * 0.35, r * 0.2, p.x, p.y, r);
      grad.addColorStop(0, '#dfe3ea');
      grad.addColorStop(1, part.kind === 'boulder' || part.kind === 'wrecker' ? '#6d6f80' : '#8a8fa0');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
      if (part.kind === 'wheel') {
        ctx.strokeStyle = '#5d6b7d';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * 0.45, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (part.kind === 'anchor') {
      const p = part.particles[0];
      if (p.fallen) continue;
      ctx.fillStyle = COLORS.anchor;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 10);
      ctx.lineTo(p.x + 8, p.y);
      ctx.lineTo(p.x, p.y + 10);
      ctx.lineTo(p.x - 8, p.y);
      ctx.closePath();
      ctx.fill();
    }
  }

  // The cart, drawn as a little wagon over its wheels.
  const cart = game.challenges.cart;
  if (cart) {
    const [wA, wB, body] = cart.particles;
    if (!wA.fallen && !wB.fallen) {
      ctx.fillStyle = '#c98f2e';
      ctx.strokeStyle = '#7a5514';
      ctx.lineWidth = 2;
      const cx = (wA.x + wB.x) / 2;
      const cy = Math.min(wA.y, wB.y) - 22;
      ctx.beginPath();
      ctx.rect(cx - 26, cy - 8, 52, 18);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#3a3f4d';
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CART', cx, cy + 5);
      void body;
    }
  }

  // Joint dots on every live particle.
  for (const p of phys.particles) {
    if (p.fallen || p.pinned) continue;
    if (p.kind === 'wheel' || p.kind === 'boulder' || p.kind === 'wrecker') continue;
    ctx.fillStyle = COLORS.joint;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBreakFlashes(ctx, game) {
  const now = game.elapsed;
  for (const f of game.breakFlashes) {
    const age = now - f.t;
    if (age > 0.6) continue;
    const alpha = 1 - age / 0.6;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = COLORS.broken;
    ctx.lineWidth = 3;
    const r = 8 + age * 26;
    ctx.beginPath();
    ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(f.x - 7, f.y - 7);
    ctx.lineTo(f.x + 7, f.y + 7);
    ctx.moveTo(f.x + 7, f.y - 7);
    ctx.lineTo(f.x - 7, f.y + 7);
    ctx.stroke();
    ctx.restore();
  }
  game.breakFlashes = game.breakFlashes.filter((f) => now - f.t <= 0.6);
}

function drawGhost(ctx, game) {
  const g = game.ghost;
  if (!g) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(242,194,48,0.9)';
  ctx.lineWidth = 3;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(g.x1, g.y1);
  ctx.lineTo(g.x2, g.y2);
  ctx.stroke();
  ctx.restore();
  const len = Math.round(Math.hypot(g.x2 - g.x1, g.y2 - g.y1));
  ctx.fillStyle = COLORS.text;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${len}px`, (g.x1 + g.x2) / 2, (g.y1 + g.y2) / 2 - 10);
}

function drawBanners(ctx, game) {
  const { state, challenges } = game;
  const W = WORLD.width;
  ctx.textAlign = 'center';

  if (state.gravityDir < 0) {
    ctx.fillStyle = COLORS.accent;
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText('GRAVITY UP', W / 2, 110);
  }

  if (state.challengeId === 'tower' && challenges.holdTimer > 0 && state.screen === 'play') {
    ctx.fillStyle = COLORS.accent;
    ctx.font = '700 30px system-ui, sans-serif';
    ctx.fillText(
      `HOLDING ${challenges.holdTimer.toFixed(1)}s / ${3}s`,
      W / 2,
      150,
    );
  }

  if (state.challengeId === 'quake' && challenges.quakeRunning) {
    const left = Math.max(0, 10 - challenges.quakeTimer);
    ctx.fillStyle = '#ff8a7a';
    ctx.font = '700 30px system-ui, sans-serif';
    ctx.fillText(`QUAKE ${left.toFixed(1)}s`, W / 2, 150);
  }

  if (state.screen === 'win' || state.screen === 'lose') {
    ctx.fillStyle = 'rgba(10,13,26,0.72)';
    ctx.fillRect(300, 220, W - 600, 190);
    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(300, 220, W - 600, 190);
    ctx.fillStyle = state.screen === 'win' ? COLORS.accent : '#ff8a7a';
    ctx.font = '700 42px system-ui, sans-serif';
    ctx.fillText(state.screen === 'win' ? 'YOU WIN!' : 'FAILED', W / 2, 290);
    ctx.fillStyle = COLORS.text;
    ctx.font = '400 18px system-ui, sans-serif';
    ctx.fillText(state.message || '', W / 2, 330);
    ctx.fillStyle = COLORS.muted;
    ctx.font = '400 15px system-ui, sans-serif';
    ctx.fillText('Press R to play again', W / 2, 372);
  }

  if (state.screen === 'title') {
    ctx.fillStyle = 'rgba(10,13,26,0.78)';
    ctx.fillRect(300, 150, W - 600, 400);
    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(300, 150, W - 600, 400);
    ctx.fillStyle = COLORS.accent;
    ctx.font = '700 54px system-ui, sans-serif';
    ctx.fillText('TUMBLEWORKS', W / 2, 230);
    ctx.fillStyle = COLORS.text;
    ctx.font = '400 19px system-ui, sans-serif';
    ctx.fillText('A physics sandbox. Build it, break it, flip gravity.', W / 2, 272);
    ctx.fillText('Pick a part, drag to place it. Welds join where parts touch.', W / 2, 300);
    ctx.fillText('TOWER: reach the sky line  •  BRIDGE: get the cart across', W / 2, 340);
    ctx.fillText('QUAKE: survive 10 seconds at 70% of your joints.', W / 2, 368);
    ctx.fillText('Gravity flips with G. Quake with the QUAKE button.', W / 2, 396);
    ctx.fillStyle = COLORS.accent;
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText('Click or press Space to start', W / 2, 470);
  }
}

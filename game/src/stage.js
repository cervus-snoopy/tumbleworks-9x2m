// Staged scenes: the four screenshots are built by script, not by hand —
// each one places the same parts, steps the simulation the same number of
// fixed steps, and lands in a readable frame. Same seed, same picture.

import { WORLD } from './config.js';

const GY = WORLD.groundY;

function stepFor(game, seconds) {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) game.step(1 / 60);
}

// A small tower on two crates: the base every scene starts from.
function baseTower(game) {
  const s = (kind, x, y, x2, y2) => game.scriptPlace(kind, x, y, x2, y2);
  s('crate', 580, GY - 24);
  s('crate', 700, GY - 24);
  s('beam', 580, GY - 48, 700, GY - 48);
  s('beam', 580, GY - 48, 640, GY - 140);
  s('beam', 700, GY - 48, 640, GY - 140);
}

export function stageShot(game, name) {
  const ch = game.challenges;
  if (name === 'title') {
    game.setChallenge('tower');
    baseTower(game);
    game.scriptPlace('boulder', 480, GY - 22);
    game.scriptPlace('wheel', 820, GY - 18);
    game.scriptPlace('crate', 900, GY - 24);
    stepFor(game, 1.2);
    game.state.screen = 'title';
  } else if (name === 'build') {
    game.setChallenge('tower');
    baseTower(game);
    stepFor(game, 1.0);
    // A beam drag in progress, as if the player is drawing the next stick.
    game.ghost = { x1: 470, y1: 560, x2: 590, y2: 440 };
    game.state.screen = 'play';
  } else if (name === 'collapse') {
    game.setChallenge('tower');
    const s = (kind, x, y, x2, y2) => game.scriptPlace(kind, x, y, x2, y2);
    s('crate', 560, GY - 24);
    s('crate', 680, GY - 24);
    s('beam', 560, GY - 48, 680, GY - 48);
    s('beam', 560, GY - 48, 620, GY - 140);
    s('beam', 680, GY - 48, 620, GY - 140);
    s('beam', 620, GY - 140, 626, GY - 240);
    s('beam', 626, GY - 240, 614, GY - 330);
    s('beam', 614, GY - 330, 626, GY - 420);
    stepFor(game, 1.2);
    // Flip gravity: the tower hangs upside down, still holding the line.
    // Only 0.35s after the flip, so the tower is mid-rise and still
    // fully in frame for the screenshot.
    game.flipGravity();
    stepFor(game, 0.35);
    ch.holdTimer = 0.4;
    game.state.screen = 'play';
  } else if (name === 'cross') {
    game.setChallenge('bridge');
    const s = (kind, x, y, x2, y2) => game.scriptPlace(kind, x, y, x2, y2);
    // A deck across the chasm: two beams plus a steel diagonal.
    s('beam', 540, GY - 8, 660, GY - 8);
    s('beam', 660, GY - 8, 790, GY - 8);
    s('steel', 540, GY - 8, 665, GY - 90);
    s('steel', 790, GY - 8, 665, GY - 90);
    s('beam', 665, GY - 90, 665, GY - 8);
    // One crate knocked loose, mid-air above the deck.
    const crate = s('crate', 640, GY - 130);
    if (crate) {
      for (const p of crate.particles) {
        p.px = p.x - 3.2;
        p.py = p.y + 2.1;
      }
    }
    stepFor(game, 0.8);
    game.sendCart();
    stepFor(game, 2.2);
    game.state.screen = 'play';
  } else {
    game.setChallenge('tower');
    game.state.screen = 'title';
  }
  game.updateHud();
}

// Challenges: the three ways to play, and what winning each one means.
// TOWER — build past the sky line and hold it. BRIDGE — get the cart
// across the chasm. QUAKE — survive ten seconds with your joints intact.
// Scoring lives here too; the Game owns the screen and the timer display.

import { QUAKE, SCORE, TOWER_HOLD_SEC, TOWER_LINE_Y, WORLD } from './config.js';

export const CHALLENGE_INFO = {
  tower: {
    label: 'TOWER',
    goal: 'Reach the SKY LINE, hold 3s',
    hint: 'Build up. Touch the sky line, then hold it.',
  },
  bridge: {
    label: 'BRIDGE',
    goal: 'Get the cart across the chasm',
    hint: 'Cart away! If it reaches the far cliff, you win.',
  },
  quake: {
    label: 'QUAKE',
    goal: 'Survive 10s at 70% of your joints',
    hint: 'Quake incoming! Hold 70% of your joints for 10 seconds.',
  },
};

export class Challenges {
  constructor(phys, parts, hooks) {
    this.phys = phys;
    this.parts = parts;
    // hooks: { onWin(reason), onLose(reason), onEvent(name) }
    this.hooks = hooks;
    this.challengeId = 'tower';
    this.holdTimer = 0;
    this.quakeTimer = 0;
    this.quakeRunning = false;
    this.cart = null;
    this.cartState = 'idle';
    this.cartTimer = 0;
    this.score = 0;
    this.maxHeight = 0;
    this.maxCartX = 0;
  }

  setChallenge(id) {
    this.challengeId = id;
    this.holdTimer = 0;
    this.quakeTimer = 0;
    this.quakeRunning = false;
    this.phys.stopQuake();
    this.cart = null;
    this.cartState = 'idle';
    this.cartTimer = 0;
    this.score = 0;
    this.maxHeight = 0;
    this.maxCartX = 0;
    this.phys.clear();
    this.parts.clear();
    if (id === 'bridge') this.spawnCart();
    return CHALLENGE_INFO[id];
  }

  spawnCart() {
    const phys = this.phys;
    const x = WORLD.cartStartX;
    const y = WORLD.groundY - 16;
    const wA = phys.addParticle('cart', x - 22, y, 0.6, 13);
    const wB = phys.addParticle('cart', x + 22, y, 0.6, 13);
    const body = phys.addParticle('cart', x, y - 18, 0.8, 8);
    const sticks = [
      phys.addStick(wA, wB, 'cart'),
      phys.addStick(wA, body, 'cart'),
      phys.addStick(wB, body, 'cart'),
    ];
    this.cart = { particles: [wA, wB, body], sticks, state: 'idle' };
    this.cartState = 'idle';
    this.maxCartX = x;
  }

  sendCart() {
    if (!this.cart || this.cartState !== 'idle') return false;
    this.cartState = 'driving';
    this.cart.state = 'driving';
    this.cartTimer = 0;
    return true;
  }

  spawnWrecker() {
    const x = 300 + Math.random() * 680;
    const phys = this.phys;
    const b = phys.addParticle('wrecker', x, 60, 0.12, 30);
    this.hooks.onEvent?.('wrecker');
    return b;
  }

  startQuake() {
    if (this.quakeRunning) return false;
    this.quakeRunning = true;
    this.quakeTimer = 0;
    this.phys.startQuake();
    this.hooks.onEvent?.('quake');
    return true;
  }

  stopQuake() {
    this.quakeRunning = false;
    this.phys.stopQuake();
  }

  // Highest point any part reaches, in pixels above the ground.
  currentHeight() {
    let top = WORLD.groundY;
    for (const p of this.phys.particles) {
      if (p.fallen || p.kind === 'wrecker') continue;
      if (p.y < top) top = p.y;
    }
    return WORLD.groundY - top;
  }

  update(dt, screen) {
    if (screen !== 'play') return;
    const phys = this.phys;

    if (this.challengeId === 'tower') {
      const h = this.currentHeight();
      if (h > this.maxHeight) {
        this.score += (h - this.maxHeight) * SCORE.heightPerPx;
        this.maxHeight = h;
      }
      const aboveLine = phys.particles.some(
        (p) => !p.fallen && p.kind !== 'wrecker' && p.y < TOWER_LINE_Y,
      );
      if (aboveLine) {
        this.holdTimer += dt;
        if (this.holdTimer >= TOWER_HOLD_SEC) {
          this.score += SCORE.winBonus;
          this.hooks.onWin?.('tower');
        }
      } else {
        this.holdTimer = 0;
      }
    }

    if (this.challengeId === 'bridge' && this.cart) {
      const [wA, wB] = this.cart.particles;
      if (this.cartState === 'driving') {
        this.cartTimer += dt;
        // Motor: push the wheels right while they touch the ground.
        for (const w of [wA, wB]) {
          if (w.fallen) continue;
          w.px -= 260 * dt * dt;
        }
        const cx = (wA.x + wB.x) / 2;
        if (cx > this.maxCartX) {
          this.score += (cx - this.maxCartX) * SCORE.cartPerPx;
          this.maxCartX = cx;
        }
        if (cx >= WORLD.cartGoalX) {
          this.cartState = 'won';
          this.cart.state = 'won';
          this.score += SCORE.winBonus;
          this.hooks.onWin?.('bridge');
        } else if (wA.fallen || wB.fallen || wA.y > 760 || wB.y > 760) {
          this.cartState = 'lost';
          this.cart.state = 'lost';
          this.hooks.onLose?.('The cart fell into the chasm.');
        }
      }
    }

    if (this.challengeId === 'quake' && this.quakeRunning) {
      this.quakeTimer += dt;
      this.score += SCORE.quakePerSec * dt;
      if (this.quakeTimer >= QUAKE.durationSec) {
        this.stopQuake();
        const integrity = phys.integrity();
        if (integrity >= QUAKE.passIntegrity) {
          this.score += SCORE.winBonus;
          this.hooks.onWin?.('quake');
        } else {
          this.hooks.onLose?.(
            `Quake over — only ${Math.round(integrity * 100)}% of joints held.`,
          );
        }
      }
    }
  }
}

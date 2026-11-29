// Game: the object that owns the world — physics, parts, challenges,
// sound and the HUD — and the public methods the input, the staged shots
// and the QA probes all call. The render loop lives in boot.js.

import { QUAKE, WORLD } from './config.js';
import { Physics } from './physics.js';
import { makeParts } from './parts.js';
import { Challenges, CHALLENGE_INFO } from './challenges.js';
import { SoundBank } from './sound.js';
import { drawWorld } from './render.js';
import { Input } from './input.js';

const BEST_KEY = 'tumbleworks-best';

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    // The ground: full in tower/quake, split by the chasm in bridge mode.
    this.ground = {
      y: WORLD.groundY,
      chasm: null,
      hasGround(x) {
        if (!this.chasm) return true;
        return x < this.chasm.x0 || x > this.chasm.x1;
      },
    };
    this.phys = new Physics(this.ground);
    this.parts = makeParts(this.phys);
    this.sound = new SoundBank();
    this.challenges = new Challenges(this.phys, this.parts, {
      onWin: (id) => this.win(id),
      onLose: (reason) => this.lose(reason),
      onEvent: (name) => this.onChallengeEvent(name),
    });
    this.state = {
      screen: 'title',
      challengeId: 'tower',
      tool: 'beam',
      gravityDir: 1,
      score: 0,
      best: 0,
      message: '',
      paused: false,
    };
    try {
      this.state.best = Number(localStorage.getItem(BEST_KEY) || 0) || 0;
    } catch {
      this.state.best = 0;
    }
    this.ghost = null;
    this.breakFlashes = [];
    this.elapsed = 0;
    this.grabbed = null;
    this.weldFirst = null;
    this.phys.onBreak = (stick) => {
      const mx = (stick.a.x + stick.b.x) / 2;
      const my = (stick.a.y + stick.b.y) / 2;
      this.breakFlashes.push({ x: mx, y: my, t: this.elapsed });
      this.sound.breakSound();
    };
    this.input = new Input(canvas, this);
  }

  // ---- screens and challenges ----

  start() {
    if (this.state.screen !== 'title') return;
    this.state.screen = 'play';
    this.sound.unlock();
    this.sound.snap();
    this.updateHud();
  }

  restart() {
    this.challenges.setChallenge(this.state.challengeId);
    this.state.screen = 'play';
    this.state.score = 0;
    this.state.message = '';
    this.state.gravityDir = 1;
    this.ground.chasm = this.state.challengeId === 'bridge' ? WORLD.chasm : null;
    this.updateHud();
  }

  setChallenge(id) {
    this.state.challengeId = id;
    this.challenges.setChallenge(id);
    this.state.screen = 'play';
    this.state.score = 0;
    this.state.message = '';
    this.state.gravityDir = 1;
    this.ground.chasm = id === 'bridge' ? WORLD.chasm : null;
    this.updateHud();
  }

  win(id) {
    if (this.state.screen !== 'play') return;
    this.state.screen = 'win';
    this.state.message = {
      tower: 'Sky line held for 3 seconds — the yard is yours.',
      bridge: 'The cart crossed the chasm. Beautiful bridge.',
      quake: 'Ten seconds of shaking — the structure stood.',
    }[id] || 'You win!';
    this.challenges.stopQuake();
    this.sound.stopQuakeRumble();
    this.sound.win();
    this.saveBest();
    this.updateHud();
  }

  lose(reason) {
    if (this.state.screen !== 'play') return;
    this.state.screen = 'lose';
    this.state.message = reason;
    this.challenges.stopQuake();
    this.sound.stopQuakeRumble();
    this.sound.lose();
    this.saveBest();
    this.updateHud();
  }

  saveBest() {
    const score = Math.floor(this.challenges.score);
    if (score > this.state.best) {
      this.state.best = score;
      try {
        localStorage.setItem(BEST_KEY, String(score));
      } catch {
        // Best score is nice-to-have, never a failure.
      }
    }
  }

  onChallengeEvent(name) {
    if (name === 'quake') this.sound.startQuakeRumble();
    if (name === 'wrecker') this.sound.breakSound();
  }

  // ---- tools ----

  selectTool(tool) {
    this.state.tool = tool;
    this.ghost = null;
    this.updateHud();
  }

  placePart(kind, x, y) {
    if (this.state.screen !== 'play') return null;
    const part = this.parts.place(kind, x, y);
    if (part) this.sound.place();
    this.updateHud();
    return part;
  }

  placeDrag(kind, x1, y1, x2, y2) {
    if (this.state.screen !== 'play') return null;
    const part = this.parts.place(kind, x1, y1, x2, y2);
    if (part) this.sound.snap();
    this.updateHud();
    return part;
  }

  // The scripted placer the tests and staged shots use.
  scriptPlace(kind, x, y, x2, y2) {
    return this.parts.place(kind, x, y, x2, y2);
  }

  grabAt(x, y) {
    let best = null;
    let bestD = 30;
    for (const p of this.phys.particles) {
      if (p.fallen || p.pinned) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best) {
      this.grabbed = best;
      best.pinned = true;
      best.x = x;
      best.y = y;
      best.px = x;
      best.py = y;
    }
    return best;
  }

  moveGrabbed(x, y) {
    if (!this.grabbed) return;
    this.grabbed.x = x;
    this.grabbed.y = y;
    this.grabbed.px = x;
    this.grabbed.py = y;
  }

  releaseGrabbed() {
    if (!this.grabbed) return;
    this.grabbed.pinned = false;
    this.grabbed = null;
  }

  weldClick(x, y) {
    let best = null;
    let bestD = 30;
    for (const p of this.phys.particles) {
      if (p.fallen) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (!best) return;
    if (!this.weldFirst) {
      this.weldFirst = best;
      return;
    }
    if (this.weldFirst !== best) {
      this.phys.addStick(this.weldFirst, best, 'weld');
      this.sound.snap();
    }
    this.weldFirst = null;
  }

  eraseAt(x, y) {
    if (this.parts.eraseAt(x, y)) this.sound.place();
    this.updateHud();
  }

  flipGravity() {
    if (this.state.screen !== 'play') return;
    this.state.gravityDir *= -1;
    this.sound.flip();
    this.updateHud();
  }

  startQuake() {
    if (this.state.screen !== 'play') return false;
    const ok = this.challenges.startQuake();
    this.updateHud();
    return ok;
  }

  sendCart() {
    if (this.state.screen !== 'play') return false;
    const ok = this.challenges.sendCart();
    if (ok) this.sound.snap();
    this.updateHud();
    return ok;
  }

  spawnWrecker() {
    if (this.state.screen !== 'play') return null;
    return this.challenges.spawnWrecker();
  }

  togglePause() {
    this.state.paused = !this.state.paused;
    this.updateHud();
  }

  toggleSound() {
    const muted = this.sound.toggleMute();
    this.updateHud();
    return muted;
  }

  // ---- simulation ----

  step(dt) {
    if (this.state.screen === 'title') return;
    if (this.state.paused) return;
    this.elapsed += dt;
    const quake = this.challenges.quakeRunning
      ? { amp: QUAKE.amplitude, freq: QUAKE.frequencyHz, jitter: QUAKE.verticalJitter, rng: Math.random }
      : null;
    this.phys.step(dt, { gravityDir: this.state.gravityDir, quake });
    this.challenges.update(dt, this.state.screen);
    this.state.score = Math.floor(this.challenges.score);
    if (this.state.score > this.state.best) this.state.best = this.state.score;
    this.updateHud();
  }

  draw() {
    drawWorld(this.ctx, this);
  }

  // ---- HUD ----

  updateHud() {
    const $ = (id) => document.getElementById(id);
    const setText = (id, text) => {
      const el = $(id);
      if (el) el.textContent = text;
    };
    setText('hud-score', `SCORE ${Math.floor(this.challenges.score)}`);
    setText('hud-best', `BEST ${this.state.best}`);
    const joints = Math.round(this.phys.integrity() * 100);
    setText('hud-joints-pct', `${joints}%`);
    const fill = $('hud-joints-fill');
    if (fill) {
      fill.style.width = `${joints}%`;
      fill.style.background = joints >= 70 ? '#58d68d' : joints >= 40 ? '#f2c230' : '#ff5d4d';
    }
    setText('hud-parts', `PARTS ${this.parts.count}/${WORLD.maxParts}`);
    setText('hud-goal', `GOAL: ${CHALLENGE_INFO[this.state.challengeId].goal}`);
    const status = $('status');
    if (status) {
      const parts = [
        `screen=${this.state.screen}`,
        `challenge=${this.state.challengeId}`,
        `score=${Math.floor(this.challenges.score)}`,
        `joints=${joints}%`,
        `parts=${this.parts.count}`,
        `gravity=${this.state.gravityDir > 0 ? 'down' : 'up'}`,
      ];
      if (this.challenges.quakeRunning) parts.push(`quake=${Math.max(0, 10 - this.challenges.quakeTimer).toFixed(1)}s`);
      if (this.challenges.cartState !== 'idle') parts.push(`cart=${this.challenges.cartState}`);
      status.textContent = parts.join(' ');
    }
    const gravBtn = $('btn-gravity');
    if (gravBtn) gravBtn.textContent = this.state.gravityDir > 0 ? 'GRAVITY DOWN' : 'GRAVITY UP';
    const soundBtn = $('btn-sound');
    if (soundBtn) soundBtn.textContent = this.sound.muted ? 'MUTED' : 'SOUND';
    // Tool and tab highlights.
    for (const el of document.querySelectorAll('[data-tool]')) {
      el.classList.toggle('active', el.dataset.tool === this.state.tool);
    }
    for (const el of document.querySelectorAll('[data-challenge]')) {
      el.classList.toggle('active', el.dataset.challenge === this.state.challengeId);
    }
  }
}

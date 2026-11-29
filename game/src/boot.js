// Boot: builds the toolbar and HUD around the canvas, starts the game
// loop, stages screenshot scenes from ?shot=, and exposes the hooks the
// QA probes use (window.__world, window.__shotReady).

import { Game } from './game.js';
import { stageShot } from './stage.js';
import { PARTS } from './config.js';

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 1);

function buildDom() {
  const root = document.getElementById('app');

  const top = document.createElement('div');
  top.id = 'topbar';
  top.innerHTML = `
    <div class="logo">TUMBLEWORKS</div>
    <div class="tabs">
      <button data-challenge="tower" class="tab active">TOWER</button>
      <button data-challenge="bridge" class="tab">BRIDGE</button>
      <button data-challenge="quake" class="tab">QUAKE</button>
    </div>
    <div class="top-right">
      <button id="btn-sound" class="mini">SOUND</button>
      <button id="btn-pause" class="mini">II</button>
    </div>`;
  root.appendChild(top);

  const hud = document.createElement('div');
  hud.id = 'hud';
  hud.innerHTML = `
    <span id="hud-score" class="hud-item">SCORE 0</span>
    <span id="hud-best" class="hud-item">BEST 0</span>
    <span class="hud-item">JOINTS <span class="bar"><span id="hud-joints-fill"></span></span> <span id="hud-joints-pct">100%</span></span>
    <span id="hud-parts" class="hud-item">PARTS 0/42</span>
    <span id="hud-goal" class="hud-item goal">GOAL: Reach the SKY LINE, hold 3s</span>`;
  root.appendChild(hud);

  const side = document.createElement('div');
  side.id = 'sidebar';
  const palette = Object.entries(PARTS)
    .map(([key, def]) => `<button data-tool="${key}" class="tool${key === 'beam' ? ' active' : ''}"><span class="glyph">${glyphFor(key)}</span>${def.label}</button>`)
    .join('');
  side.innerHTML = `
    <div class="section">BUILD</div>
    <div class="palette">${palette}</div>
    <div class="section">TOOLS</div>
    <div class="palette">
      <button data-tool="grab" class="tool"><span class="glyph">✋</span>Grab</button>
      <button data-tool="weld" class="tool"><span class="glyph">⚭</span>Weld</button>
      <button data-tool="erase" class="tool"><span class="glyph">✕</span>Erase</button>
    </div>
    <div class="section">TEST</div>
    <button id="btn-quake" class="wide">QUAKE</button>
    <button id="btn-wrecker" class="wide">WRECKER</button>
    <button id="btn-cart" class="wide">SEND CART</button>
    <button id="btn-gravity" class="wide">GRAVITY DOWN</button>
    <button id="btn-reset" class="wide">RESET</button>
    <div id="status"></div>`;
  root.appendChild(side);
}

function glyphFor(kind) {
  return {
    beam: '╱',
    steel: '╲',
    crate: '▣',
    wheel: '◉',
    boulder: '●',
    rope: '∿',
    anchor: '◆',
  }[kind] || '■';
}

buildDom();

const canvas = document.getElementById('yard');
const game = new Game(canvas);
window.__world = game;

document.querySelectorAll('[data-tool]').forEach((el) => {
  el.addEventListener('click', () => game.selectTool(el.dataset.tool));
});
document.querySelectorAll('[data-challenge]').forEach((el) => {
  el.addEventListener('click', () => game.setChallenge(el.dataset.challenge));
});
document.getElementById('btn-quake').addEventListener('click', () => game.startQuake());
document.getElementById('btn-wrecker').addEventListener('click', () => game.spawnWrecker());
document.getElementById('btn-cart').addEventListener('click', () => game.sendCart());
document.getElementById('btn-gravity').addEventListener('click', () => game.flipGravity());
document.getElementById('btn-reset').addEventListener('click', () => game.restart());
document.getElementById('btn-sound').addEventListener('click', () => game.toggleSound());
document.getElementById('btn-pause').addEventListener('click', () => game.togglePause());

// A staged screenshot scene plays out before the first frame is shown.
if (shotName) {
  stageShot(game, shotName);
  game.draw();
  window.__shotReady = true;
} else {
  game.updateHud();
}

let last = performance.now();
let acc = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  let n = 0;
  while (acc >= 1 / 60 && n < 5) {
    game.step(1 / 60);
    acc -= 1 / 60;
    n++;
  }
  if (n === 5) acc = 0;
  game.draw();
  if (!shotName && window.__shotReady !== true) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
void seed;

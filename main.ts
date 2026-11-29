// TUMBLEWORKS — Gravity Yard entry (Node 22, standard library only).
// Hands the game in: copies game/ and screenshots/ from beside this file
// to /output and writes /output/dossier.json with the vendored make.fun
// library. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Every path is resolved from this file's own location, never from the
// working directory: the grader runs it from another directory entirely.

import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The grader collects the outputs as another user: leave every file
// world-readable and every directory traversable.
function makeReadable(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      chmodSync(path, 0o755);
      makeReadable(path);
    } else if (entry.isFile()) {
      chmodSync(path, 0o644);
    }
  }
}

// The scorer's caps: only text_max_bytes shapes the dossier's bytes; the
// rest refuse an entry the scorer would refuse.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  chmodSync(join(out, 'dossier.json'), 0o644);
  makeReadable(join(out, 'game'));
  makeReadable(join(out, 'screenshots'));
  console.log('dossier.json written');
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${explainRefusal(out, err)}`);
  process.exitCode = 1;
}

// A short, plain-English account of the first refusal, so a local run
// tells the maker what to fix before submitting.
function explainRefusal(dir, err) {
  const notes = [];
  const shotsDir = join(dir, 'screenshots');
  try {
    const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.'));
    if (shots.length === 0) notes.push('screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > 4) notes.push(`screenshots/ has ${shots.length} files (max 4)`);
    for (const name of shots) {
      const size = statSync(join(shotsDir, name)).size;
      if (size > 262144) notes.push(`screenshots/${name} is ${size} bytes (max 262144)`);
    }
  } catch {
    notes.push('screenshots/ cannot be read');
  }
  const gameDir = join(dir, 'game');
  try {
    if (!existsSync(join(gameDir, 'index.html'))) notes.push('game/index.html is missing');
  } catch {
    notes.push('game/ cannot be read');
  }
  const detail = notes.length > 0 ? ` (${notes.join('; ')})` : '';
  return `buildDossier refuses this entry${detail} — ${err.message}`;
}

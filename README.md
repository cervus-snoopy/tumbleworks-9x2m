[![Bounty](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![Rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/cervus-snoopy/tumbleworks-9x2m/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![Reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/cervus-snoopy/tumbleworks-9x2m/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

# TUMBLEWORKS — Gravity Yard

A physics sandbox game for the [make.fun best physics sandbox game bounty](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300). Build it, break it, flip gravity.

## How to play

Serve the game locally and open it in desktop Chrome:

```
node serve.ts
# http://localhost:8080
```

Pick a part from the left palette, drag to place it. Welds join where parts
touch. Three challenges, top bar:

- **TOWER** — build past the dashed SKY LINE and hold it for 3 seconds.
- **BRIDGE** — build a deck across the chasm, then SEND CART across it.
- **QUAKE** — survive 10 seconds of shaking with at least 70% of your
  joints intact. A weak, unbraced tower will not survive; a low,
  triangulated bunker will.

Shortcuts: `G` flips gravity, `Q` starts a quake, `R` restarts, `Space`
starts, `1–7` pick a build part, `P` pauses.

## The physics

A from-scratch Verlet engine: particles joined by breakable sticks. Beams
snap at 16% stretch, steel at 32%, crates at 28%; ropes only pull, never
push. Joints break with a red flash and a sound. Gravity flips up or down
on demand, and the quake shakes the whole yard sideways.

## Layout

- `main.ts` — the Node 22 entrypoint: copies `game/` and `screenshots/`
  to the output and writes `dossier.json` with the vendored make.fun
  library.
- `game/` — the playable game as static files: `index.html` plus ES
  modules under `game/src/` (one clear job each: physics, parts,
  challenges, rendering, input, sound, staged shots, boot).
- `screenshots/` — four real renders of the game's own code.
- `shots.json` — the four staged scenes the screenshots come from.
- `vendor/makefun-game.ts` — the kit's library, copied unchanged.

## License

MIT — see [LICENSE](LICENSE).

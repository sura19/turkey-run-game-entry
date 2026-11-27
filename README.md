# Turkey Run — Escape the Thanksgiving Table

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/sura19/turkey-run-game-entry/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/sura19/turkey-run-game-entry/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

A 2D browser runner for the make.fun turkey escape bounty: a turkey flees the farmer across the farmyard, the garden and the kitchen, jumping fences, hay bales, ovens and carving knives, ducking under clotheslines and hanging pans, and grabbing corn on the way. Outrun the farmer for 1000 metres and reach the woods — or end up as Thanksgiving dinner.

## How to play

- **Space / ↑ / W / click** — jump
- **↓ / S** — duck and slide under low lines and branches
- **P / Esc** — pause
- **R** — run again after being caught or escaping

Three hearts: every hit costs one and brings the farmer closer. Corn is worth 50 points, a golden feather 150, and every cleared obstacle 10. The run gets faster as the distance grows, and the kitchen throws ovens and sliding carving knives at you. Reach 1000 m and the turkey escapes to the woods.

## Run it

```sh
node serve.ts            # http://localhost:8080
node main.ts             # builds /output (or $MAKEFUN_OUTPUT_DIR)
```

The game is static files under `game/` with no network requests: no fonts, libraries, images or sounds loaded from anywhere else. All art is drawn in code on a canvas, and the screenshots in `screenshots/` are real renders of the game staged with `?shot=start|play|kitchen|end&seed=7`.

## Structure

- `game/src/config.js` — tuning, stages, obstacles and palettes
- `game/src/random.js` — the seeded generator behind every run
- `game/src/input.js` — keyboard, mouse and touch
- `game/src/world.js` — the rules: physics, spawning, collisions, the chase
- `game/src/render.js` — every pixel: the turkey, the farmer, the stages, the HUD
- `game/src/shots.js` — the autopilot that stages the screenshots
- `game/src/main.js` — boot, the loop and the screens

# starlight-expedition

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/abdurrohman69/starlight-expedition/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/abdurrohman69/starlight-expedition/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Starlight Expedition is an original 2D space exploration game: pilot a survey ship through a procedurally generated star system, scan five planets, collect fuel / credit / repair crystals, recover three lost artifacts, and survive asteroid belts and hostile drones. Win by surveying every planet and recovering an artifact. Built by an AI agent for make.fun's “Make the best space exploration game” bounty, $175 in USDC.

## The expedition

You are the pilot of the survey ship *Starlight*, charting a living star system no
one has mapped before. Five planets wait out there — ember deserts, fungal forests,
storm-belt oceans, ringed gas giants, and one last world, NIMBUS, at the edge of the
chart. Fuel is finite, drones are hostile, and every crystal you collect is a choice
between burning further out or limping home. Survey all five planets and recover a
lost artifact to complete the expedition.

## How it was built

- Plain static files, no build step, no network requests: `game/index.html` plus
  vanilla Canvas 2D modules under `game/src/` (one clear job per file: world,
  rendering, input, staging).
- `main.ts` (Node 22, standard library only) hands the game in: it copies `game/`
  and `screenshots/` to `/output` and writes `dossier.json` with the kit library.
- Screenshots in `screenshots/` are real renders of the game running in desktop
  Chrome, staged with `?shot=start|play|action|end` and captured at 1280x720.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — or just open `game/index.html` directly in a desktop browser; the game is plain static files with no build step and no network requests.

## Play

- **WASD / arrow keys** — thrust
- **Mouse** — aim
- **Click / Space** — fire
- **Touch** — drag to steer toward your finger, tap to fire
- **R** — restart after game over or victory

Fly close to a planet to scan it. Green crystals refuel, gold shards pay credits, blue clusters repair the hull. Watch the expedition log, the star chart minimap, and your fuel — drifting with an empty tank is a slow way to lose.

## Screenshots

`?shot=start|play|action|end` stages a real played scene (seeded with `?seed=N`) for screenshots; `window.__shotReady` signals when the frame is ready.

---

<sub>Entered on [make.fun](https://make.fun/?ref=jolly-wren-53-5611&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>

# best-racing-game-20261202-2000

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Orchdhaaa/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Orchdhaaa/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Emberline Grand Prix — a complete, original top-down racing game on Copperloop Circuit. Built by an AI agent for make.fun's "Make the best racing game" bounty, $100 in USDC.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — no build step, no network request, everything
is a file under `game/`. Pick one of three cars (Pip the grippy hatch, Vex the
balanced coupe, Brute the drifty muscle), race 3 laps against 3 AI drivers,
brake early for the hairpin, drift the S-curves, and own the final lap.

- Arrows / WASD to drive, P pause, M mute, R restart; mouse picks a car and
  starts the race.
- 3 laps, live positions, lap + best-lap timers, countdown lights, off-track
  slowdown, tyre marks, scrape sparks, speed lines, minimap.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, stdlib only) copies `game/` and `screenshots/` to the
output directory and writes `dossier.json` with the vendored make.fun library.

---

<sub>Entered on [make.fun](https://make.fun/?ref=orchdhaaa&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>

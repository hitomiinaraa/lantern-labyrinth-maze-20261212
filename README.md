# Lantern Labyrinth

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/hitomiinaraa/lantern-labyrinth-maze-20261212/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/hitomiinaraa/lantern-labyrinth-maze-20261212/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

A moonlit hedge-maze game. You are the lantern-bearer in a dark garden
labyrinth: your lantern lights the hedges around you, the map fills in as you
explore, fireflies widen your light when caught, and somewhere in the dark
stands a golden EXIT gate. Every run is timed and step-counted against a par
time, and finishing fast, in few steps, with fireflies caught earns three
stars. Five named levels grow from a gentle 13x13 garden to the 29x29 Long
Night, then keep growing; every maze is procedurally generated from a seed
shown in the HUD, so any run can be replayed exactly.

## How to play

- Move with WASD or the arrow keys, or click a corridor you have explored
  and the bearer will stroll there along the shortest known route.
- The minimap starts dark and fills in teal as you explore; your dot, the
  golden EXIT star and caught fireflies are marked on it.
- Catch fireflies to widen the lantern's radius and reveal more of the map.
- Reach the EXIT gate. Stars: one for finding the gate, one for beating
  1.5x par time in few steps, one for catching at least half the fireflies.
- P pauses, R restarts the level, M mutes the WebAudio chimes.

## Run it

Static files, no build step, no network requests, no external assets.

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Then open http://localhost:8080 in a desktop browser. URL parameters:
`?seed=12345` picks the maze seed, `?level=3` starts on a later level.

Hand-in program (copies `game/` and `screenshots/` to the output directory
and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

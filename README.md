# Ember Coast Grand Prix

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/yudhisutawan77/makefun-racing-game-20261202/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/yudhisutawan77/makefun-racing-game-20261202/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A sunset coastal circuit racer for the [make.fun "Make the best racing game" bounty](https://make.fun/bounty/best-racing-game-20261202-2000). Three laps around the volcano against three rivals — brake early into the hairpin, drift the S-curves, ride the boost pads on the back straight.

## Play

Open `game/index.html` in desktop Chrome (or `node serve.ts` and visit http://localhost:8080). No network, no build step.

- **WASD / Arrow keys** — drive
- **SPACE** — drift (handbrake)
- **R** — restart, **M** — mute

## The race

- A closed-loop coastal circuit with a shape you can read at a glance: long start straight, volcano hairpin, S-curves, sweeping west bend
- 4 cars (you + Marina, Volt, Keiko), each with its own colour, number and skill
- Lap counter, speed readout, live position, lap/best times, race-progress bar and a minimap
- Checkered finish line, 3-2-1 start lights, boost pads, off-track slowdown, drift smoke and skid marks
- Results table with total and best-lap times when the race ends

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `game/` — the playable game, plain static files (`index.html` + `src/*.js`)
- `game/src/` — one job per file: `config` (track + cars), `track` (spline circuit), `car` (arcade physics + drift), `ai` (rival drivers), `world` (race state + timing), `render` (canvas + HUD), `audio` (synth sounds), `shots` (staged screenshots), `input`, `main`
- `screenshots/` — 4 real renders of the game's own code (start, mid-race, overtake, finish)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## Screenshots

| Start | Mid-race |
| --- | --- |
| ![start](screenshots/1-start.jpg) | ![play](screenshots/2-play.jpg) |

| Overtake | Finish |
| --- | --- |
| ![overtake](screenshots/3-overtake.jpg) | ![finish](screenshots/4-finish.jpg) |

Built for [make.fun](https://make.fun) — an entry in the best racing game bounty. MIT licensed.

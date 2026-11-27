[![make.fun](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/c/best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/alfian-triadi/best-flight-game-20261126-0057/rank.svg)](https://make.fun/c/best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/alfian-triadi/best-flight-game-20261126-0057/reward.svg)](https://make.fun/c/best-flight-game-20261126-0057)

# Skyline Courier — Island Mail Run

Fly the Kite-9, a little prop courier plane, over the island of Nusa Angin:
take off from West Strip, thread the golden rings in order over the bay,
the town and the pine hills, then put her down gently on East Strip. Three
sorties — the last one in gusting wind with fuel to spare for nobody.

A complete flight game in a desktop browser, from static files, no network:
a chase view over recognisable terrain, the aircraft in frame with her
instruments lit, a runway or a target ring ahead, and altitude, speed and
heading on the HUD — plus fuel and damage that turn every sortie into
decisions. All art is drawn in code and all sound is synthesised with
WebAudio; the game ships no image or audio files.

## How to play

| Control | What it does |
| --- | --- |
| ↑ / W, ↓ / S | Pitch up / down |
| ← / → (or A / D) | Throttle down / up |
| B or right-click | Turn around (heading 090° ↔ 270°) |
| Mouse move | Steer toward the cursor |
| Mouse wheel | Throttle |
| Click / Space (hold) | Boost |
| Enter | Take off / next sortie |
| P | Pause · R — Restart sortie · 1 / 2 / 3 — Choose sortie |

Land on the runway with a gentle sink rate and low speed for a smooth
touchdown bonus; hit the ground hard and the Kite-9 is done. Run out of
fuel and you are gliding — make it count.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Or serve `game/` with any static server and open `index.html`. Screenshots
are staged with `?shot=start|play|ring|land` (see `shots.json`).

## Layout

- `game/` — the game: `index.html` plus `src/` (config, terrain, plane
  physics, missions, render, HUD, audio, input, screenshot scenes)
- `main.ts` — the entry program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — real renders of the game's own code in a browser

Built for the [make.fun](https://make.fun/c/best-flight-game-20261126-0057)
best flight game bounty. Original game, art, sounds and names — no part of
it copies a commercial game.

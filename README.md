# Merpati Sky Run

An original flight game for make.fun's "Make the best flight game" bounty.
A dove jet, a wide valley, and rings to thread — played in a desktop
browser from static files, keyboard and mouse, no network requests.

## How to play

```
node serve.ts
```

Open http://localhost:8080, pick a mission, and fly:

- **Arrows** — pitch and bank. **W / S** — throttle. **Space** — brake.
- **P** pause, **R** restart, **M** menu, **N** mute.
- Fly through the glowing rings. Low passes under 45 m pay a bonus.
  Watch the fuel — each ring tops it up a little.
- **Ring Run** — thread 10 rings over the valley.
- **River Run** — stay low over the river and thread 8 rings.
- **Sunset Landing** — pass 4 rings, turn back, and put her down on
  the runway: gentle descent, speed between 20 and 58 m/s, wings level.

## Layout

- `game/` — the playable game as static files (`index.html` + `src/`).
  No libraries, no build step, no network.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/`
  to `/output` and writes `dossier.json` with `vendor/makefun-game.ts`.
- `screenshots/` — four real renders of the game's own code, taken in a
  headless browser from `?shot=…&seed=7` (see `shots.json`).
- `serve.ts` — a tiny static server for local play-testing.

## Hand in

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`.

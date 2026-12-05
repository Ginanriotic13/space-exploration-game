# Plan — Kestrel: The Nadir Gate

An original, offline space-exploration game for make.fun's "best space exploration game"
bounty (`best-space-exploration-game-20261204-1200`).

## Concept

The player pilots the survey ship **Kestrel** across a small, hand-authored star sector
called the **Hollow Reach**. The sector holds eight named sites: a friendly waystation,
five planets and moons, a derelict, and the ancient **Nadir Gate**. The goal is to recover
three **star shards**, then return to the Nadir Gate and open it.

- **Real-time flight with drift**: A/D or Left/Right turn, W/Up thrust, S/Down retro-brake.
  The ship keeps its momentum, drains fuel while thrusting, and leaves an engine trail.
- **Scanning**: fly inside a site's scan ring and hold Space (or click the Scan button) to
  run a scan. Scans reveal a discovery, add a log entry, and change the next move:
  refuel, repair, scanner upgrade, or a shard.
- **Hidden sites**: scanning the gas giant Vesper upgrades the scanner and reveals two
  hidden sites (a derelict and a pulsar) where two of the three shards wait.
- **Resource loop**: FUEL is spent by thrust and must be replenished at discoveries or the
  waystation; HULL is damaged by drifting asteroid shards and repaired at the station;
  SALVAGE is the score. Route choice matters because the outer sites cost more fuel.
- **Progression / win**: collect 3/3 shards, fly to the Nadir Gate, and scan it to open the
  gate. A victory screen shows the run's stats, and R restarts.

## Controls

- **W / Up** thrust, **S / Down** retro-brake, **A D / Left Right** turn.
- **Space** scan while inside a site's ring; **E** dock/refuel/repair at the waystation.
- **Mouse**: hover a site for its dossier, click a site to set a waypoint/selection,
  click the on-screen Scan / Dock / Restart buttons.
- **P / Escape** pause, **R** restart on the win or pause screen.

## Screens

1. Title screen — logo, premise, controls, live starfield, launch prompt.
2. Play — ship in flight, planets/sites, fuel and hull bars, salvage counter, shard progress,
   right-hand discovery log, selected-site dossier and scan ring.
3. Scanning / discovery — scan progress ring and a discovery toast written to the log.
4. Victory — the Nadir Gate open, run stats, restart prompt.

## Technical shape

- `game/index.html` plus small ES modules, one clear job each:
  - `config.js` — tuning numbers, palette, site table.
  - `random.js` — seeded mulberry32.
  - `world.js` — simulation: ship physics, fuel/hull, scan logic, discoveries, win.
  - `input.js` — keyboard/pointer state and one-shot actions.
  - `render.js` — canvas drawing of space, planets, ship, HUD, log, panels.
  - `shots.js` — deterministic `?shot=start|play|scan|win&seed=N` staging.
  - `main.js` — boot, fixed-step loop, screens, `window.__GAME_READY__`.
- No libraries, no network, no external assets. Sound is synthesized with WebAudio only
  (small optional thruster/scan/discovery cues), with a mute toggle.
- `?seed=` fixes star placement and asteroid drift. `?shot=` stages a deterministic frame,
  paints twice, then sets `window.__GAME_READY__ = true`.

## Milestones

- M0: preflight, wallet MATCH, repo decision (approved: create public repo).
- M1: starter copy, vendor hash check, README/LICENSE/owner.json, main.ts run.
- M2: game implementation + deterministic shots.
- M3: screenshots (3–4 real Chrome renders, ≤256 KiB each), play-test, offline check.
- M4: dossier verification, gate checks, commit and push, submit.

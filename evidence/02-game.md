# M2 — Game implementation

## Structure

`game/index.html` boots one ES module graph under `game/src/` — no build step, no libraries:

| Module | Job |
| --- | --- |
| `config.js` | Tuning numbers, palette, UI layout, fiction strings. |
| `random.js` | Seeded mulberry32 PRNG (deterministic starfield + drift). |
| `sites.js` | 8 site definitions, scan effects, discoveries, radii. |
| `world.js` | Simulation: ship physics, fuel/hull/salvage, scan + dock logic, win. |
| `input.js` | Keyboard/pointer state and one-shot actions. |
| `audio.js` | Synthesized WebAudio cues only (no audio files), mute toggle. |
| `space.js` | Canvas painter: sky, planets, station, gate, ship, scan FX. |
| `hud.js` | HUD, discovery log, dossier card, action button, title/pause/win overlays. |
| `render.js` | Composes a frame and maps screen→world coordinates. |
| `shots.js` | Deterministic `?shot=start\|play\|scan\|win&seed=N` staging. |
| `main.js` | Boot, fixed-step loop, screen state, readiness signal. |

## Determinism and readiness

- `?seed=N` fixes star placement and asteroid drift, so a query is reproducible.
- A shot builds the world, stages the requested scene, paints it, waits two
  `requestAnimationFrame` paints, then sets `window.__GAME_READY__ = true`. Before that the
  flag is `false`/undefined, so a capture never photographs a half-drawn frame.

## Playtest

`tools/playtest.mjs` drives headless Chrome over the DevTools protocol. It passed **20/20**:

```
PASS  starts on title screen  (title)
PASS  Space launches from title  (play)
PASS  W thrusts the ship  (moved 97.9px)
PASS  thrust burns fuel  (100.0 -> 96.9)
PASS  holding Space scans Ember  (progress 1)
PASS  scan writes a discovery to the log  (3 entries)
PASS  scan raises salvage  (15)
PASS  E docks at Halcyon and refuels  (100)
PASS  dock repairs the hull  (100)
PASS  three shard sites grant 3 shards  (3)
PASS  scanner upgrade reveals hidden sites  (8 visible)
PASS  P pauses the game  (paused)
PASS  P resumes the game  (play)
PASS  opening the gate wins  (true/win)
PASS  R restarts a fresh run  (play shards=0)
PASS  mouse click launches from title  (play)
PASS  clicking a site selects it  (ember)
PASS  holding the Scan button scans with the mouse  (progress 1)
PASS  no runtime exceptions
PASS  no console errors
```

All JS modules were also syntax-checked with `node --check` (OK for every `game/src/*.js`).

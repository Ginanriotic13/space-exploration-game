# Kestrel: The Nadir Gate

[![make.fun — best space exploration game](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Ginanriotic13/space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Ginanriotic13/space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

**Kestrel: The Nadir Gate** is an original, offline space-exploration game. You pilot the
survey ship *Kestrel* through the Hollow Reach, a hand-authored star sector of planets,
moons and a derelict. Manage fuel and hull, scan sites for discoveries, recover three lost
star shards, and open the ancient Nadir Gate. Every run is a small route-planning puzzle:
the outer sites are rich but far, and fuel is finite.

## Play

The game is plain static files in `game/` and needs no build step and no network.

```sh
node serve.ts
```

Then open <http://localhost:8080> in desktop Chrome. You can also serve `game/` with any
static HTTP server and open `index.html`.

### Controls

| Input | Action |
| --- | --- |
| `W` / `↑` | Thrust |
| `S` / `↓` | Retro-brake |
| `A` `D` / `←` `→` | Turn |
| `Space` | Scan a site while inside its ring |
| `E` | Dock, refuel and repair at Waystation Halcyon |
| Mouse | Hover a site for its dossier, click to select it, click HUD buttons |
| `P` / `Esc` | Pause |
| `R` | Restart |

### Goal

Scan the sector's sites, collect **3 star shards**, then fly to the **Nadir Gate** and scan
it. Discoveries refuel the ship, repair the hull, upgrade the scanner, and reveal hidden
sites. The discovery log records everything the survey finds.

## Build the entry

`main.ts` copies `game/` and `screenshots/` into `MAKEFUN_OUTPUT_DIR` (default `/output`,
or `out/` locally) and writes `dossier.json` with `buildDossier` from
`vendor/makefun-game.ts`:

```sh
node main.ts
```

## Screenshots

The screenshots under `screenshots/` are real renders of the game taken in Chrome through
the deterministic scene queries in `shots.json`.

## License

MIT. See [LICENSE](./LICENSE). `vendor/makefun-game.ts` is the make.fun kit's library,
copied unchanged.

## Links

- Bounty: <https://make.fun/bounty/best-space-exploration-game-20261204-1200>
- make.fun: <https://make.fun>

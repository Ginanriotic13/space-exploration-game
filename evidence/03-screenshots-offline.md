# M3 — Screenshots and offline check

## Screenshots

Four real Chrome renders at 1280×720, captured through `tools/capture.mjs` (DevTools
protocol) from the deterministic queries in `shots.json`. First by name is the cover.

| File | Query | Bytes | Size | ≤256 KiB |
| --- | --- | --- | --- | --- |
| `1-play.jpg` (cover) | `?shot=play&seed=7` | 133745 | 1280×720 | yes |
| `2-title.jpg` | `?shot=start&seed=7` | 76978 | 1280×720 | yes |
| `3-scan.jpg` | `?shot=scan&seed=7` | 139713 | 1280×720 | yes |
| `4-win.jpg` | `?shot=win&seed=7` | 85897 | 1280×720 | yes |

All four are JPEG q92, long side 1280 (≤1280), short side 720 (≥480). The starter's
sample screenshots were removed; only these four remain in `screenshots/`.

## Offline check

Every reference reachable from `game/index.html` resolves to a `data:` URI or a file under
`game/`:

- `index.html` loads only `./src/main.js` (and uses a `data:,` favicon). No external font,
  image, script or stylesheet.
- All module imports are relative (`./config.js`, `./world.js`, …). No bare specifiers, no
  import map, no dynamic `import()`.
- No `fetch`, `XMLHttpRequest`, `WebSocket`, `http(s):` or protocol-relative `//` strings
  anywhere in `game/`.
- Sound is synthesized with WebAudio (`new AudioContext()`); there is no audio file.

Scan result:

```
http(s) / // refs in game/ : none
fetch/XHR/import()         : none
external asset refs        : none (only relative module <script> and AudioContext)
```

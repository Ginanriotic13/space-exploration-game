# M4 — Build, dossier and submission

## main.ts

`node main.ts` copies `game/` and `screenshots/` into `MAKEFUN_OUTPUT_DIR` (default
`/output`, local `out/`) and writes `dossier.json` with `buildDossier` from the unchanged
`vendor/makefun-game.ts`.

Verified:

- Exit code `0`.
- `out/dossier.json` written (682861 bytes, schema `makefun/dossier/v1`).
- The file is byte-for-byte what `buildDossier('out', caps)` returns (`rebuild matches
  file: true`).
- Running twice into two directories produced identical SHA-256 for `dossier.json`
  (`4006734b…f83c`) and zero differing copied files — reproducible.

## Gate checks

- `game/` — 13 files/directories, 96651 bytes (caps: 993 entries, 48 MiB).
- Longest relative path: 13 UTF-8 bytes (cap 1000).
- No symbolic links. `game/index.html` 1347 bytes (cap 1 MiB).
- 4 screenshots, each a whole JPEG ≤256 KiB, 1280×720 (long ≤1280, short ≥480).
- No network references from `game/` (see M3).
- Dossier ≤1.5 MiB (682861 bytes).

## Dossier contents

The dossier's judge view lists `game/index.html` and the eleven `game/src/*.js` modules
with their sizes and declarations, plus the four screenshots as the contact sheet. No other
files are exposed.

## Repository

- Public GitHub repository: `Ginanriotic13/space-exploration-game`.
- `vendor/makefun-game.ts` SHA-256:
  `dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129` (unchanged kit).
- `LICENSE` is MIT with `SPDX-License-Identifier: MIT`.
- `README.md` shows this competition's three live make.fun badges (competition, rank,
  reward) with owner/name filled in, and links to make.fun.
- `.makefun/owner.json` holds the wallet (`{"wallet": "<base58>"}`) and no secret.

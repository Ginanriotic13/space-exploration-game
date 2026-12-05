# M1 — Skeleton

## Starter copy

Copied the contents of the kit's `starter/` into `$REPO` (do not use `makefun init` for a
GitHub repository entry):

```powershell
Copy-Item "$KIT\starter\*" $REPO -Recurse -Force
```

Files added: `main.ts`, `serve.ts`, `shots.json`, `LICENSE`, `game/`, `screenshots/`,
`vendor/makefun-game.ts`.

## Vendor library integrity

```powershell
(Get-FileHash "$REPO\vendor\makefun-game.ts" -Algorithm SHA256).Hash.ToLower()
```

Output:

```
dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129
```

Expected: `dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129` — MATCH.
`vendor/makefun-game.ts` is unchanged.

## Entry files

- `README.md` — this competition's three live make.fun badges with the real owner/repo
  (`Ginanriotic13/space-exploration-game`), a link to the bounty page, description, run
  instructions and controls. No template placeholders.
- `LICENSE` — MIT with `SPDX-License-Identifier: MIT`.
- `.makefun/owner.json` — written programmatically from the login keypair's wallet (a
  wallet on the connected account); the address was not echoed.

## Dossier run

```powershell
Set-Location $REPO
New-Item -ItemType Directory -Force -Path "$REPO\out" | Out-Null
$env:MAKEFUN_OUTPUT_DIR = "$REPO\out"
node "$REPO\main.ts"
```

Exit code 0. `out\dossier.json` written (109574 bytes at this stage) with no refusal.
`out/game/` and `out/screenshots/` were copied as expected.

## Outcome

Skeleton PASS. Proceed to M2, replacing the starter game with the original entry.

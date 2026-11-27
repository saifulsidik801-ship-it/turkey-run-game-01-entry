# Gobble Dash — A Thanksgiving Escape

[![competition](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/saifulsidik801-ship-it/turkey-run-game-01-entry/rank.svg)](https://make.fun/bounty/turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/saifulsidik801-ship-it/turkey-run-game-01-entry/reward.svg)](https://make.fun/bounty/turkey-run-game-01)

A turkey escape game for [make.fun's turkey-run-game-01](https://make.fun/bounty/turkey-run-game-01) ($250, top 20 share).

You are a turkey on Thanksgiving morning. The farmer is behind you with a pitchfork
and a pocket full of carving knives, the brick oven is already lit, the cook is out
with a cleaver, and the woods are 1200 metres away — through the farmyard, the
cornfield and the kitchen yard. Run, jump the fences, hay bales, scarecrows and the
oven, duck the flat knives, HIDE in the haystacks when the dog starts sniffing,
grab corn to build your combo, and don't get caught.

## Play

Open `game/index.html` in a desktop browser (no network, no build step) or serve the
`game/` folder with any static server.

- **Arrows / WASD** — run (hold Right to sprint)
- **Space / Up / W** — jump
- **Down / S** — duck under flat knives; hold DOWN beside a haystack to HIDE
- **P** — pause, **Space / click** — start and restart

HUD shows score, stage, distance to the woods, combo, lives, and how close the
farmer is. The farmer chases, pauses to search ("?") and sprints when the dog
barks you out ("SPOTTED!"). Get caught (farmer reaches you, or 0 lives) or escape
(1200 m) — both end screens offer a restart.

## How it is built

Plain Canvas 2D, everything drawn in code — four stage palettes (dawn-gold farmyard,
golden cornfield, lamplit kitchen yard, dark-green woods), barns, windmills, corn
walls, scarecrows, pigs, laundry lines, the dog, the cook, the turkey, the farmer,
the oven and the knives. No image, font or sound files; the few sounds are
synthesized with WebAudio. The world is seeded, so `?seed=N` always grows the same
four stages, and `?shot=title|play|chase|escaped&seed=N` stages the four screenshots
by playing the real rules forward with an autopilot.

## Hand-in

`main.ts` (Node 22) copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the vendored `vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are real renders of the game's own code, taken at 1280x720.

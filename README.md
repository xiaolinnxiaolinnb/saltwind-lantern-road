# Saltwind — The Lantern Road

[![make.fun bounty](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/xiaolinnxiaolinnb/saltwind-lantern-road/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/xiaolinnxiaolinnb/saltwind-lantern-road/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)

An original, complete open-world game that plays offline in a desktop browser.
Cross the Saltwind Archipelago on foot and by sail-cart, follow the amber
Lantern Road across bridges and islands, gather three lantern shards, fuse them
at the windmills, relight the lighthouse and open the festival at dusk.

Entry for the make.fun bounty
[Make the best open world game](https://make.fun/bounty/best-open-world-game-20261224-0000).

## Play

Open `game/index.html` in a desktop browser — no build step, no network.
Or serve the folder: `python3 -m http.server` then visit `/game/`.

- **WASD / arrows** move, **Shift** sprint, **E** talk / collect
- **F** enter or leave the sail-cart, **mouse** aim / hold to walk, **wheel** zoom
- **M** full archipelago map, **N** jump day/night

## What's inside

- A seeded archipelago: 8 islands, 6 towns, harbors, windmills, a lighthouse,
  an observatory, a night market and a festival strand
- A 5-stage quest with an amber route marker, compass distance and live minimap
- Drivable sail-cart, wandering villagers with dialogue, shells to collect
- Day/night cycle with lit windows, lantern glow, fireflies and fireworks
- Synthesized WebAudio soundscape — no audio files

## Hand-in

`node main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` via the vendored `vendor/makefun-game.ts`.

MIT licensed. See `LICENSE`.

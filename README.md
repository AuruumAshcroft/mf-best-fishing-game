# Lantern Tide — a fishing day

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/AuruumAshcroft/mf-best-fishing-game/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/AuruumAshcroft/mf-best-fishing-game/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

A complete fishing game in one static page: cast into the reeds, open water
or the deep centre, read nibbles from the real bite, fight the fish on a
tension line, then sell the catch, upgrade your tackle and fill the
collection log across three spots and four hours of changing light.
Built for the make.fun "Make the best fishing game" bounty — canvas 2D,
synthesised WebAudio sound, no libraries, no network, no build step.

## How to play

Open `game/index.html` in a desktop browser (or serve the folder:
`python3 -m http.server -d game`). Everything is keyboard + mouse.

1. **Cast** — hold SPACE / mouse to charge the power meter, release to
   throw. Where the bobber lands matters: the reeds, open water and the
   deep centre hold different fish.
2. **Read the bite** — small bobber dips are nibbles, fake-outs that scare
   the fish if you strike. The real bite plunges with a splash and a big
   **!** — hook it fast, early or late loses it.
3. **Fight** — hold to reel, release to give line. Keep the tension needle
   in the **green**: pin it in the red and the line snaps, let it go slack
   and the hook shakes free. Fish run, surge and leap; they tire as you
   gain line.
4. **Grow** — every catch pays coins by weight and rarity. Spend them in
   the tackle shop (rod reach + control, bait that draws rarer fish, line
   that forgives strain), fill the 18-species collection log, and finish
   the day's goals: catch 10, log 8 species, earn 600 coins, land a
   Legendary.

## Features

- **18 species** across Common / Rare / Epic / Legendary, each drawn from
  its own body plan and pattern (stripes, spots, patches, lantern-glow),
  with preferred spot, hour and water zone — Blossom Koi at dusk in the
  pond, the Lantern Wyrm deep off the pier at night.
- **3 spots** (Reed Pond, River Bend, Lantern Pier) and a **day cycle**:
  every 3 catches the light moves dawn → day → dusk → night, repainting
  sky, water and which fish are feeding.
- **Tension reeling** with rod bend, line colour strain, leaping fish,
  stamina and distance — reading the fight, not mashing.
- **Shop + log + day summary**: three upgrade tracks, a species grid with
  counts and best weights, field-guide hints, and "what the day was worth".
- **Polish**: animated water with sun/moon and lantern reflections,
  splash particles, ripples, screen shake on big catches, and a fully
  synthesised soundscape (cast whoosh, plop, bite splash, reel clicks,
  rarity-pitched catch jingles).

## Controls

| Input | Action |
|---|---|
| Hold SPACE / mouse | Charge cast / reel in a fight |
| Release | Throw the cast / give line |
| SPACE / click on the plunge | Hook the fish |
| 1 / 2 / 3 | Change spot (Reed Pond, River Bend, Lantern Pier) |
| L | Collection log & tackle shop (1-3 buy) |
| ? / H | Help |
| M | Mute |
| ← / → | Previous / next spot |

## Layout

- `game/index.html` + `game/src/*.js` — the game, split by job:
  `fish-species.js`, `spots-and-times.js`, `casting.js`, `bite-and-hook.js`,
  `reeling-tension.js`, `shop-and-upgrades.js`, `collection-log.js`,
  `render-water-and-sky.js`, `render-fish.js`, `audio-synth.js`,
  `game-state.js`, `main.js`.
- `main.ts` — Node 22 hand-in: pre-flight checks, copies `game/` and
  `screenshots/` to the output dir, writes `dossier.json` via the vendored
  `vendor/makefun-game.ts`. Run: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`
- `screenshots/` — four 1280×720 renders of the game's own code
  (`?shot=cover|bite|catch|log&seed=1` deterministic scenes).

MIT licensed. Original names, art and sounds.

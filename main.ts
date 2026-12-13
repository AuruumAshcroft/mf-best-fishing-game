// Lantern Tide — make.fun entry wiring (Node 22, standard library only).
//
// The game itself is the static site in game/ (index.html + ES modules in
// game/src/, canvas 2D, WebAudio synth, no network, no build step). This
// program is the hand-in: it pre-flight checks the entry, copies game/ and
// screenshots/ to the output directory, and writes dossier.json with the
// vendored make.fun library so the scorer reads exactly what was shipped.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Deterministic: the same input tree always writes the same bytes.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// ---- pre-flight: fail fast, before copying anything, if the entry is
// incomplete. A missing screenshot or a stray empty game/ should stop the
// hand-in here, not at the grader.
const problems: string[] = [];
const mustExist: Array<[string, string]> = [
  ['game/index.html', 'the playable page'],
  ['game/src/main.js', 'the game entry module'],
  ['vendor/makefun-game.ts', 'the vendored make.fun library'],
  ['screenshots', 'the screenshot directory'],
];
for (const [rel, what] of mustExist) {
  if (!existsSync(join(here, rel))) problems.push(`missing ${rel} (${what})`);
}

const shotsDir = join(here, 'screenshots');
const shots = existsSync(shotsDir)
  ? readdirSync(shotsDir).filter((f) => /\.(jpe?g|png)$/i.test(f)).sort()
  : [];
if (shots.length < 3 || shots.length > 4) {
  problems.push(`screenshots/ must hold 3-4 images, found ${shots.length}`);
}
for (const shot of shots) {
  const bytes = statSync(join(shotsDir, shot)).size;
  if (bytes > 262144) problems.push(`screenshots/${shot} is ${bytes} bytes, over the 256 KiB cap`);
  if (bytes === 0) problems.push(`screenshots/${shot} is empty`);
}

const srcDir = join(here, 'game', 'src');
const modules = existsSync(srcDir) ? readdirSync(srcDir).filter((f) => f.endsWith('.js')).sort() : [];
if (modules.length < 6) {
  problems.push(`game/src/ should split the game into modules, found ${modules.length}`);
}

if (problems.length > 0) {
  console.error('Lantern Tide pre-flight failed:');
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}

// ---- copy the entry into the output directory ----
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(shotsDir, join(out, 'screenshots'), { recursive: true });

// ---- dossier: the scorer's caps, identical to the kit's ----
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const gameBytes = modules.reduce((sum, f) => sum + statSync(join(srcDir, f)).size, 0);
  console.log('Lantern Tide — entry written');
  console.log(`  game modules : ${modules.length} files, ${gameBytes} bytes (${modules.join(', ')})`);
  console.log(`  screenshots  : ${shots.join(', ')}`);
  console.log(`  dossier.json : ${Buffer.byteLength(dossier)} bytes`);
  console.log(`  output       : ${out}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused: ${err.message}`);
    process.exit(1);
  }
  throw err;
}

// Turkey Run, a make.fun turkey-run-game-01 entry (Node 22, standard library
// only). The game is the static files under game/ — one canvas page and its
// ES modules, no library, no network request — and this program hands it in:
// it copies game/ and screenshots/ from beside this file into the output
// directory and writes output/dossier.json, the summary the judge reads,
// with the vendored make.fun library. Run it with MAKEFUN_OUTPUT_DIR set
// outside the grader, or let the grader's /output be the target:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// This file's own directory is the repository root; the output directory is
// the grader's /output, or MAKEFUN_OUTPUT_DIR when one is set.
const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Copy the game in whole, then the screenshots beside it.
mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

// The caps the scorer enforces: at most four screenshots, each at most
// 256 KiB; at most 993 files and 48 MiB under game/; no path under game/
// over 1000 bytes; and the dossier's own text at most 160 KiB. The dossier
// must be byte for byte what the library writes from the copied files, so
// it is built after the copies, from the output directory itself.
writeFileSync(
  join(outputDir, 'dossier.json'),
  buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);

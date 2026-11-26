// Merpati Sky Run — the hand-in program (Node 22, standard library only).
// It gathers the game and its screenshots from beside this file and writes
// the dossier the judge reads, with make.fun's own library, into /output
// (or MAKEFUN_OUTPUT_DIR outside the grader). It runs twice in the grader
// and both runs must write the same bytes, so it does nothing but copy
// files and build the dossier, in a fixed order, with no clock or random
// input anywhere.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps, as the kit's RULES.txt gives them: only the text
// cap shapes the dossier's bytes, the rest refuse an entry the scorer
// would refuse, so the program fails here exactly where the gate would.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(name) {
  const from = join(repoRoot, name);
  if (!existsSync(from)) return;
  cpSync(from, join(outDir, name), { recursive: true });
}

mkdirSync(outDir, { recursive: true });
copyTree('game');
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
copyTree('screenshots');

writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, CAPS));

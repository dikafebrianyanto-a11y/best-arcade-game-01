// Senja Orbit — the hand-in program.
//
// This file takes the finished game and hands it to make.fun: it copies the
// playable game and its screenshots into the output directory and writes the
// dossier the sealed scorer compares byte for byte. It is deliberately
// boring — every interesting decision lives in game/src/*.js — because the
// grader runs this program twice and the two runs must produce identical
// bytes, on a read-only repository, with no network and ten seconds.
//
// Layout it expects at the repository root (its own directory):
//   game/         the static game, index.html at its root
//   screenshots/  three or four renders of the game, JPEG or PNG
//   vendor/makefun-game.ts   the kit's dossier library, unchanged
//
// Layout it writes to the output directory:
//   game/         a fresh copy of game/
//   screenshots/  a fresh copy of screenshots/
//   dossier.json  buildDossier's dossier of the copied trees
//
// The output directory itself is never removed: the grader mounts it as a
// volume, so deleting it fails the run. Only the files inside the two copied
// trees are cleared, so a stale file from an earlier run can never survive
// into the handed-in copy.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDossier } from './vendor/makefun-game.ts';

// ---------------------------------------------------------------- locations

/** The repository root: the directory this file lives in. */
const REPO_ROOT = dirname(fileURLToPath(import.meta.url));

/**
 * Where the handed-in copy goes. Outside the grader the environment
 * variable stands in for /output; inside the grader it is /output.
 */
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** The two trees the entry hands in, relative to both roots. */
const HANDED_IN_TREES = ['game', 'screenshots'] as const;

/** The dossier caps the bounty's gate uses (see the kit's RULES.txt). */
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
} as const;

// ---------------------------------------------------------------- helpers

/**
 * The contents of a directory, emptied in place. The directory itself is
 * kept — only what sits inside it goes — so a mounted output volume is
 * never unlinked. A missing directory is already empty.
 */
function emptyDirectoryContents(dir: string): void {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    rmSync(join(dir, name), { recursive: true, force: true });
  }
}

/**
 * One handed-in tree, copied fresh: whatever an earlier run left inside
 * the destination tree is cleared first, then the source tree is copied
 * over it, files and directories alike.
 */
function refreshTree(name: (typeof HANDED_IN_TREES)[number]): void {
  const source = join(REPO_ROOT, name);
  const destination = join(OUTPUT_DIR, name);
  emptyDirectoryContents(destination);
  mkdirSync(destination, { recursive: true });
  cpSync(source, destination, { recursive: true });
}

// ---------------------------------------------------------------- the hand-in

/**
 * Hand the game in, in order:
 *   1. make sure the output directory exists (creating it is safe; it is
 *      a plain directory, never the mounted volume itself);
 *   2. copy game/ and screenshots/ fresh, clearing stale files first;
 *   3. build the dossier from the copied trees and write it as
 *      dossier.json — buildDossier reads the output directory, so the
 *      dossier describes exactly what was handed in, nothing else.
 *
 * The dossier is deterministic: the same trees write the same bytes, so
 * the grader's two runs agree.
 */
function handIn(): void {
  mkdirSync(OUTPUT_DIR, { recursive: true });
  for (const tree of HANDED_IN_TREES) refreshTree(tree);
  const dossier = buildDossier(OUTPUT_DIR, DOSSIER_CAPS);
  writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossier);
}

handIn();

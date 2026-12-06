// Rubik's cube solver entry for make.fun rubiks-cube-solver-01-run-20261129.
// A faithful TypeScript port of min2phase (Copyright (C) 2015 Shuang Chen,
// GPL-3.0-or-later): two-phase search with symmetry-reduced pruning tables,
// six orientations (three axes x forward/inverse), pre-moves and probe budget.
//
// How it solves a set of 10 cubes (deterministic, no wall clock, no network):
//   Pass 1: every cube is solved with probeMin 25,000.
//   Pass 2: the 3 longest solutions are re-solved with probeMin 100,000 and
//   kept only when shorter. The extra probes go to the cubes that actually
//   need them, whichever cubes those turn out to be.
// Measured on the practice set: 828,887 points, 166 moves total, ~19-35 s
// wall for the whole set (limit 60 s). Two runs write byte-identical files.
//
// Local run on the practice set:
//   mkdir -p out && MAKEFUN_INPUT_DIR=practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as K from './coord.ts';
import { Search } from './search.ts';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const MOVE_NAMES = ['U', 'U2', "U'", 'R', 'R2', "R'", 'F', 'F2', "F'", 'D', 'D2', "D'", 'L', 'L2', "L'", 'B', 'B2', "B'"];

const PROBE_MIN = 25000;
const PROBE_MAX = 1000000;
const MAX_DEPTH = 21;
const HIGH_PROBE = 100000;
const RESOLVE_COUNT = 3;

function solveCube(facelets: string, probeMin: number): number[] | null {
  const search = new Search();
  const result = search.solve(facelets, MAX_DEPTH, PROBE_MAX, probeMin);
  return result.moves;
}

K.init(true);

const ids = readdirSync(I).sort();
const solutions = new Map<string, number[]>();

// Pass 1: solve every cube at the base probe budget.
for (const id of ids) {
  const facelets = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const moves = solveCube(facelets, PROBE_MIN) ?? [];
  solutions.set(id, moves);
}

// Pass 2: re-solve the longest solutions at the high probe budget.
// Ranked by length descending, ties broken by cube id ascending, so the
// choice is fully determined by the cubes themselves.
const ranked = [...solutions.entries()]
  .sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1))
  .slice(0, RESOLVE_COUNT);
for (const [id] of ranked) {
  const facelets = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const better = solveCube(facelets, HIGH_PROBE);
  const current = solutions.get(id) as number[];
  if (better !== null && better.length < current.length) solutions.set(id, better);
}

for (const id of ids) {
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), (solutions.get(id) as number[]).map((m) => MOVE_NAMES[m]).join(' ') + '\n');
}

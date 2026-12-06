# Rubik's Cube Solver — min2phase port

[![Rubik's Cube Solver](https://make.fun/badge/rubiks-cube-solver-01-run-20261206.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)
[![Rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/zesty-pika-87/rubiks-cube-solver-01-entry/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)
[![Reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/zesty-pika-87/rubiks-cube-solver-01-entry/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)

A faithful TypeScript port of [min2phase](https://github.com/cs0x7f/min2phase)
(Copyright (C) 2015 Shuang Chen, GPL-3.0-or-later) that solves a set of 10
Rubik's cubes in one run, for the
[make.fun rubiks-cube-solver-01-run-20261206 bounty](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206).

## How it works

Two-phase search with symmetry-reduced pruning tables, six orientations
(three axes × forward/inverse), pre-moves and a probe budget — the same
algorithm as min2phase, translated line by line into TypeScript (`search.ts`,
`coord.ts`, `cubie.ts`, `util.ts`). Pruning tables are generated at runtime,
so the repository stays small (~55 KB, far under the 1 MiB cap).

On top of the port, `main.ts` runs a two-pass adaptive probe budget:

1. **Pass 1:** every cube is solved with probeMin 25,000.
2. **Pass 2:** the 3 longest solutions are re-solved with probeMin 100,000
   and kept only when shorter — the extra probes go to the cubes that
   actually need them, whichever cubes those turn out to be.

The program is fully deterministic: fixed probe budgets, no wall clock, no
randomness, no network. Two runs write byte-identical `solution.txt` files.

```sh
mkdir -p out && MAKEFUN_INPUT_DIR=practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Measured on the practice set

- **828,887 points** (166 moves total, 16.6 average; per-cube 812,500 /
  822,837 / 812,500 / 896,889 / 908,651 / 812,500 / 812,500 / 755,556 /
  832,099 / 822,837), scored with the kit's official scorer.
- Wall ~19–35 s for the whole set (limit 60 s).
- Every solution independently verified by replaying it on the cube.

## License

GPL-3.0-or-later — see [LICENSE](LICENSE). The solver core is a port of
min2phase by Shuang Chen; the entry driver (`main.ts`) and the adaptive
probe-budget pass are written for this entry.

---

Built for make.fun — https://make.fun/?ref=1aaz13gb
